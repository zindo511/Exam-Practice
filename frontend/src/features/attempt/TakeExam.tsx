import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Drawer, Input, Modal } from 'antd';
import {
    CheckOutlined,
    ClockCircleOutlined,
    SendOutlined,
    FlagFilled,
    FlagOutlined,
    LeftOutlined,
    RightOutlined,
    UnorderedListOutlined,
} from '@ant-design/icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthContext';
import { DIFFICULTY_LABELS } from '../questions/api';
import { partOf, splitParts } from '../questions/examParts';
import { BrandLogo } from '../../shared/BrandLogo';
import { ApiError } from '../../shared/http';
import { initials } from '../../shared/initials';
import { MathText } from '../../shared/math/MathText';
import { OptionImage, QuestionImage } from '../../shared/QuestionImage';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import {
    FINISHED_CODES,
    reportEvent,
    saveAnswer,
    sendHeartbeat,
    submitAttempt,
    type AnswerValue,
    type ReceivedAttempt,
} from './api';
import { questionLayout } from './questionLayout';
import styles from './Attempt.module.css';
import { answerState, chooseStatement, isAnswered, isTrueFalseValue } from './answerState';
import { elapsedNow, formatClock, formatTimeOfDay, remainingMs } from './clock';
import { keyAction, loadFlags, saveFlags } from './examKeys';
import { exitFullscreen, fullscreenSupported, isFullscreen } from './fullscreen';
import { FullscreenGate } from './FullscreenGate';
import { TrueFalseInput } from './TrueFalseInput';

const LETTERS = 'ABCDEF';

/** Ngừng gõ bao lâu thì lưu đáp án của câu trả lời ngắn. */
const TEXT_SAVE_DELAY_MS = 800;

/** Giống giới hạn của backend (ADR-0025). */
const MAX_TEXT_ANSWER = 200;

/** Còn dưới 5 phút thì đồng hồ đổi màu cam. */
const WARN_MS = 5 * 60_000;

/** Mất focus quá bao lâu thì mới báo giáo viên (giám sát), để lỡ bấm ra ngoài một chút không bị tính. */
const FOCUS_GRACE_MS = 2000;

/** Gửi tín hiệu còn kết nối mỗi 15 giây khi bật giám sát (ADR-0031); quá 45 giây không thấy nhịp thì giáo viên thấy mất kết nối. */
const HEARTBEAT_INTERVAL_MS = 15_000;

/** Đợi bao lâu sau khi đổi câu thì gửi nhịp cập nhật câu đang xem, tránh spam khi bấm chuyển câu liên tiếp. */
const QUESTION_HEARTBEAT_DEBOUNCE_MS = 400;

type FailedSave = {
    position: number;
    answer: AnswerValue;
};

/** Bật hoặc tắt một lựa chọn của câu nhiều đáp án (ADR-0033); kết quả đã sắp xếp. */
function toggleOption(value: AnswerValue | undefined, option: number): number[] {
    const chosen = Array.isArray(value) ? value : [];
    return chosen.includes(option)
        ? chosen.filter((o) => o !== option)
        : [...chosen, option].sort((a, b) => a - b);
}

/**
 * Màn làm bài: một câu mỗi lần, chọn là lưu ngay; câu trả lời ngắn lưu khi ngừng gõ, rời ô hoặc chuyển câu.
 * `attempt` được tải lại định kỳ để cập nhật hạn chót; đáp án trên màn hình là của học sinh, không bị ghi đè khi
 * tải lại.
 */
export function TakeExam({ attempt }: { attempt: ReceivedAttempt }) {
    useDocumentTitle(`${attempt.title} – Làm bài`);
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const questions = attempt.questions;
    const total = questions.length;
    const currentStorageKey = `attempt-${attempt.id}-current`;
    const [current, setCurrent] = useState(() => {
        if (total === 0) {
            return 0;
        }
        try {
            const raw = sessionStorage.getItem(currentStorageKey);
            const parsed = raw === null ? NaN : Number(raw);
            return Number.isInteger(parsed) && parsed >= 0 && parsed < total ? parsed : 0;
        } catch {
            return 0;
        }
    });
    const [paletteOpen, setPaletteOpen] = useState(false);
    const [answers, setAnswers] = useState<Record<number, AnswerValue>>(() => Object.fromEntries(
        questions.flatMap((q): [number, AnswerValue][] => {
            if (q.selectedOption !== null) {
                return [[q.questionId, q.selectedOption]];
            }
            if (q.selectedOptions !== null && q.selectedOptions.length > 0) {
                return [[q.questionId, q.selectedOptions]];
            }
            if (q.trueFalse !== null) {
                return [[q.questionId, { trueFalse: q.trueFalse }]];
            }
            return q.textAnswer !== null ? [[q.questionId, q.textAnswer]] : [];
        }),
    ));
    const answersRef = useRef<Record<number, AnswerValue>>(answers);
    const [inFlightCount, setInFlightCount] = useState(0);
    const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
    const [failedSaves, setFailedSaves] = useState<Record<number, FailedSave>>({});
    const failedSavesRef = useRef<Record<number, FailedSave>>({});
    const queuedCount = useRef<Record<number, number>>({});
    const [warning, setWarning] = useState(false);
    const [fullscreen, setFullscreen] = useState(() => !fullscreenSupported() || isFullscreen());
    // Đọc lại mỗi lần tải bài làm (15 giây); giáo viên bật hay tắt giữa giờ thì các effect dưới tự chạy lại.
    const proctored = attempt.proctored;
    /** Có giám sát mà chưa toàn màn hình thì che đề; trình duyệt không hỗ trợ (iPhone) thì không che (ADR-0022). */
    const blocked = proctored && !fullscreen;
    const [confirming, setConfirming] = useState(false);
    const [now, setNow] = useState(elapsedNow);
    /** Câu học sinh đánh dấu "xem lại sau"; chỉ lưu trong trình duyệt. */
    const [flags, setFlags] = useState<Set<number>>(() => loadFlags(attempt.id));

    function toggleFlag(questionId: number): void {
        setFlags((old) => {
            const next = new Set(old);
            if (!next.delete(questionId)) {
                next.add(questionId);
            }
            saveFlags(attempt.id, next);
            return next;
        });
    }

    useEffect(() => {
        try {
            sessionStorage.setItem(currentStorageKey, String(current));
        } catch {
            // Trình duyệt chặn storage hoặc hết dung lượng thì bỏ qua.
        }
    }, [currentStorageKey, current]);

    /** Nhảy tới một câu, ví dụ từ danh sách câu chưa làm trong hộp nộp bài hoặc ngăn kéo di động. */
    function goTo(index: number): void {
        setConfirming(false);
        setPaletteOpen(false);
        setCurrent(index);
    }

    const reloadAttempt = () => void queryClient.invalidateQueries({ queryKey: ['attempt', attempt.id] });

    // Lưu lần lượt, để lần chọn sau không bị lần chọn trước ghi đè khi request về không theo thứ tự.
    const saves = useRef<Promise<void>>(Promise.resolve());

    function setFailedSave(questionId: number, item: FailedSave): void {
        const next = { ...failedSavesRef.current, [questionId]: item };
        failedSavesRef.current = next;
        setFailedSaves(next);
    }

    function clearFailedSave(questionId: number): void {
        if (failedSavesRef.current[questionId] === undefined) {
            return;
        }
        const next = { ...failedSavesRef.current };
        delete next[questionId];
        failedSavesRef.current = next;
        setFailedSaves(next);
    }

    function enqueueSave(questionId: number, position: number, answer: AnswerValue): void {
        queuedCount.current[questionId] = (queuedCount.current[questionId] ?? 0) + 1;
        setInFlightCount((count) => count + 1);
        saves.current = saves.current.then(() => saveAnswer(attempt.id, questionId, answer).then(
            () => {
                if (typeof answer === 'string') {
                    sentText.current[questionId] = answer;
                }
                clearFailedSave(questionId);
                setLastSavedAt(new Date());
            },
            (error: unknown) => {
                if (error instanceof ApiError && FINISHED_CODES.includes(error.code)) {
                    clearFailedSave(questionId);
                    reloadAttempt();
                } else {
                    setFailedSave(questionId, { position, answer });
                }
            },
        ).finally(() => {
            const nextQueued = (queuedCount.current[questionId] ?? 1) - 1;
            if (nextQueued <= 0) {
                delete queuedCount.current[questionId];
            } else {
                queuedCount.current[questionId] = nextQueued;
            }
            setInFlightCount((count) => Math.max(0, count - 1));
        }));
    }

    function pick(questionId: number, position: number, option: number): void {
        const sameOption = answersRef.current[questionId] === option;
        const hasFailed = failedSavesRef.current[questionId] !== undefined;
        const alreadyQueued = (queuedCount.current[questionId] ?? 0) > 0;
        if (sameOption && (!hasFailed || alreadyQueued)) {
            return;
        }
        const next = { ...answersRef.current, [questionId]: option };
        answersRef.current = next;
        setAnswers(next);
        enqueueSave(questionId, position, option);
    }

    /** Câu nhiều đáp án: mỗi lần bấm là lưu cả danh sách lựa chọn; bỏ hết thì câu thành bỏ trống. */
    function toggle(questionId: number, position: number, option: number): void {
        const chosen = toggleOption(answersRef.current[questionId], option);
        const next = { ...answersRef.current };
        if (chosen.length === 0) {
            delete next[questionId];
        } else {
            next[questionId] = chosen;
        }
        answersRef.current = next;
        setAnswers(next);
        enqueueSave(questionId, position, chosen);
    }

    /**
     * Câu đúng sai: mỗi lần bấm là lưu cả 4 ý; bỏ chọn hết thì gửi toàn `null`, backend xóa đáp án. Giữ giá trị toàn
     * `null` trên màn hình (không xóa khỏi `answers`) để lần thử lại sau lỗi mạng gửi đúng trạng thái mới nhất.
     */
    function chooseTrueFalse(questionId: number, position: number, index: number, flag: boolean): void {
        const value = chooseStatement(answersRef.current[questionId], index, flag);
        const next = { ...answersRef.current, [questionId]: value };
        answersRef.current = next;
        setAnswers(next);
        enqueueSave(questionId, position, value);
    }

    // Câu trả lời ngắn: chỉ một ô gõ hiện trên màn hình, nên giữ một đáp án đang chờ lưu là đủ.
    const pendingText = useRef<{ questionId: number; position: number; text: string; timer: number } | null>(null);
    /** Text đã gửi lên thành công gần nhất của từng câu, để rời ô mà không sửa gì thì không gửi lại. */
    const sentText = useRef<Record<number, string>>(Object.fromEntries(
        questions.filter((q) => q.textAnswer !== null).map((q) => [q.questionId, q.textAnswer!]),
    ));

    /** Lưu ngay đáp án đang chờ (nếu có) hoặc thử lại câu trả lời ngắn đang lỗi / chưa đồng bộ. */
    function flushText(index: number = current): void {
        const pending = pendingText.current;
        if (pending !== null) {
            window.clearTimeout(pending.timer);
            pendingText.current = null;
            if (
                (sentText.current[pending.questionId] ?? '') === pending.text
                && failedSavesRef.current[pending.questionId] === undefined
                && (queuedCount.current[pending.questionId] ?? 0) === 0
            ) {
                return;
            }
            enqueueSave(pending.questionId, pending.position, pending.text);
            return;
        }
        const active = questions[index];
        if (active === undefined || active.type !== 'SHORT_ANSWER') {
            return;
        }
        if ((queuedCount.current[active.questionId] ?? 0) > 0) {
            return;
        }
        const currentAnswer = answersRef.current[active.questionId];
        const currentText = typeof currentAnswer === 'string' ? currentAnswer : '';
        const hasFailed = failedSavesRef.current[active.questionId] !== undefined;
        const hasUnsent = currentAnswer !== undefined && currentText !== (sentText.current[active.questionId] ?? '');
        if (hasFailed || hasUnsent) {
            enqueueSave(active.questionId, index + 1, currentText);
        }
    }

    function typeAnswer(questionId: number, position: number, text: string): void {
        if (pendingText.current !== null && pendingText.current.questionId !== questionId) {
            flushText();
        }
        const next = { ...answersRef.current, [questionId]: text };
        answersRef.current = next;
        setAnswers(next);
        if (pendingText.current !== null) {
            window.clearTimeout(pendingText.current.timer);
        }
        pendingText.current = { questionId, position, text, timer: window.setTimeout(() => flushText(), TEXT_SAVE_DELAY_MS) };
    }

    function retryFailedSaves(): Promise<void> {
        flushText();
        for (const [questionIdKey, entry] of Object.entries(failedSavesRef.current)) {
            const questionId = Number(questionIdKey);
            if ((queuedCount.current[questionId] ?? 0) > 0) {
                continue;
            }
            const latestAnswer = answersRef.current[questionId] ?? entry.answer;
            enqueueSave(questionId, entry.position, latestAnswer);
        }
        return saves.current;
    }

    // Chuyển câu (bằng nút, phím hay danh sách câu) thì lưu ngay câu vừa gõ.
    useEffect(() => () => flushText(current), [current]);

    const submit = useMutation({
        mutationFn: async (mode: 'manual' | 'timeout') => {
            flushText();
            let settled: Promise<void>;
            do {
                settled = saves.current;
                await settled;
            } while (settled !== saves.current);
            if (Object.keys(failedSavesRef.current).length > 0) {
                await retryFailedSaves();
                do {
                    settled = saves.current;
                    await settled;
                } while (settled !== saves.current);
            }
            const remainingFailed = Object.values(failedSavesRef.current)
                .sort((a, b) => a.position - b.position);
            if (mode === 'manual' && remainingFailed.length > 0) {
                const positions = remainingFailed.map((item) => item.position).join(', ');
                throw new Error(
                    `Chưa lưu được câu ${positions}. Vui lòng kiểm tra mạng rồi thử lại trước khi nộp bài.`,
                );
            }
            return submitAttempt(attempt.id);
        },
        onSuccess: (result) => {
            queryClient.setQueryData(['attempt', attempt.id], { ...result, receivedAt: elapsedNow() });
            void queryClient.invalidateQueries({ queryKey: ['my-sessions'] });
            void queryClient.invalidateQueries({ queryKey: ['my-session', attempt.sessionId] });
        },
        onError: (error) => {
            if (error instanceof ApiError && FINISHED_CODES.includes(error.code)) {
                reloadAttempt();
            }
        },
    });

    const remaining = remainingMs(attempt.deadline, attempt.serverTime, attempt.receivedAt, now);

    useEffect(() => {
        const timer = setInterval(() => setNow(elapsedNow()), 1000);
        return () => clearInterval(timer);
    }, []);

    // Thông báo nhẹ bằng aria-live tại các mốc 5 phút và 1 phút còn lại.
    const announcedMilestones = useRef({
        five: remaining <= WARN_MS,
        one: remaining <= 60_000,
    });
    const [timerAnnouncement, setTimerAnnouncement] = useState('');

    useEffect(() => {
        if (remaining > 0 && remaining <= 60_000 && !announcedMilestones.current.one) {
            announcedMilestones.current.one = true;
            announcedMilestones.current.five = true;
            setTimerAnnouncement('Còn 1 phút làm bài.');
        } else if (remaining > 60_000 && remaining <= WARN_MS && !announcedMilestones.current.five) {
            announcedMilestones.current.five = true;
            setTimerAnnouncement('Còn 5 phút làm bài.');
        }
    }, [remaining]);

    // Hết giờ thì tự nộp một lần; tránh gọi trùng nếu học sinh đang bấm nộp bài thủ công.
    const autoSubmitted = useRef(false);
    useEffect(() => {
        if (remaining === 0 && !autoSubmitted.current && !submit.isPending && !submit.isSuccess) {
            autoSubmitted.current = true;
            setConfirming(false);
            submit.mutate('timeout');
        }
    }, [remaining, submit]);

    // Rời tab thì báo giáo viên và nhắc học sinh. Gửi lỗi thì thôi, không làm phiền học sinh.
    useEffect(() => {
        if (!proctored) {
            setWarning(false);
            return undefined;
        }
        function onVisibility(): void {
            const hidden = document.visibilityState === 'hidden';
            reportEvent(attempt.id, hidden ? 'TAB_HIDDEN' : 'TAB_VISIBLE').catch(() => undefined);
            if (hidden) {
                setWarning(true);
            }
        }
        document.addEventListener('visibilitychange', onVisibility);
        return () => document.removeEventListener('visibilitychange', onVisibility);
    }, [attempt.id, proctored]);

    // Mất focus mà trang vẫn hiển thị: học sinh dùng ứng dụng khác (máy tính, nhắn tin) đè lên trang mà không rời tab.
    // Chỉ báo khi mất quá FOCUS_GRACE_MS, để thông báo hệ thống hay lỡ bấm ra taskbar không bị tính. Rời tab cũng
    // làm mất focus nhưng đã có TAB_HIDDEN, nên lúc hết hạn mà trang bị ẩn thì bỏ qua để không báo hai lần.
    useEffect(() => {
        if (!proctored) {
            return undefined;
        }
        let timer: number | undefined;
        let reported = false;
        function onBlur(): void {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => {
                if (document.visibilityState === 'visible' && !document.hasFocus()) {
                    reported = true;
                    reportEvent(attempt.id, 'FOCUS_LOST').catch(() => undefined);
                    setWarning(true);
                }
            }, FOCUS_GRACE_MS);
        }
        function onFocus(): void {
            window.clearTimeout(timer);
            if (reported) {
                reported = false;
                reportEvent(attempt.id, 'FOCUS_RETURNED').catch(() => undefined);
            }
        }
        window.addEventListener('blur', onBlur);
        window.addEventListener('focus', onFocus);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('blur', onBlur);
            window.removeEventListener('focus', onFocus);
        };
    }, [attempt.id, proctored]);

    // Thoát toàn màn hình thì báo giáo viên và che đề bằng màn chắn. Chỉ báo lúc thoát, không báo khi mở trang
    // mà chưa toàn màn hình (tải lại trang, vào từ link) vì trình duyệt không cho tự vào lại.
    // Giáo viên tắt giám sát thì trả lại màn hình bình thường; listener đã gỡ trước nên không bị báo là thoát.
    useEffect(() => {
        if (!proctored) {
            exitFullscreen();
            return undefined;
        }
        if (!fullscreenSupported()) {
            return undefined;
        }
        setFullscreen(isFullscreen());
        function onFullscreenChange(): void {
            const on = isFullscreen();
            setFullscreen(on);
            if (!on) {
                reportEvent(attempt.id, 'FULLSCREEN_EXIT').catch(() => undefined);
            }
        }
        document.addEventListener('fullscreenchange', onFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
    }, [attempt.id, proctored]);

    const question = questions[current]!;
    const done = questions.filter((q) => isAnswered(answers[q.questionId])).length;
    const left = total - done;
    const progressPct = total > 0 ? Math.round((done / total) * 100) : 0;

    const timeUp = remaining === 0;

    // Giữ thứ tự câu đang xem (từ 1) và câu vừa gửi gần nhất trong ref để đồng bộ giữa nhịp 15s và lúc đổi câu.
    const currentQuestion = current + 1;
    const currentQuestionRef = useRef(currentQuestion);
    currentQuestionRef.current = currentQuestion;
    const lastHeartbeatQuestionRef = useRef<number | null>(null);

    // Gửi heartbeat định kỳ khi kỳ thi bật giám sát để giáo viên phát hiện rớt mạng (ADR-0031).
    // Lỗi mạng thì bỏ qua im lặng — chính việc vắng nhịp quá 45 giây là tín hiệu mất kết nối ở phía server.
    useEffect(() => {
        if (!proctored || timeUp) {
            lastHeartbeatQuestionRef.current = null;
            return undefined;
        }
        const beat = () => {
            const q = currentQuestionRef.current;
            lastHeartbeatQuestionRef.current = q;
            sendHeartbeat(attempt.id, q).catch(() => undefined);
        };
        beat();
        const timer = window.setInterval(beat, HEARTBEAT_INTERVAL_MS);
        const onVisibility = () => {
            if (document.visibilityState === 'visible') {
                beat();
            }
        };
        document.addEventListener('visibilitychange', onVisibility);
        window.addEventListener('online', beat);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', onVisibility);
            window.removeEventListener('online', beat);
        };
    }, [attempt.id, proctored, timeUp]);

    // Khi đổi câu thì gửi nhịp bổ sung sau một khoảng debounce ngắn để "Đang xem câu X" cập nhật theo kịp "Đã làm x/y".
    useEffect(() => {
        if (!proctored || timeUp || lastHeartbeatQuestionRef.current === currentQuestion) {
            return undefined;
        }
        const timer = window.setTimeout(() => {
            if (lastHeartbeatQuestionRef.current === currentQuestion) {
                return;
            }
            lastHeartbeatQuestionRef.current = currentQuestion;
            sendHeartbeat(attempt.id, currentQuestion).catch(() => undefined);
        }, QUESTION_HEARTBEAT_DEBOUNCE_MS);
        return () => window.clearTimeout(timer);
    }, [attempt.id, proctored, timeUp, currentQuestion]);

    // Phím tắt: A–F chọn đáp án, ← → chuyển câu. Không bắt khi đề đang bị che, hộp nộp bài đang mở hay đã hết giờ.
    // Đang đứng ở một lựa chọn (radio) thì để mũi tên chạy như mặc định của trình duyệt.
    useEffect(() => {
        function onKeyDown(event: KeyboardEvent): void {
            if (blocked || confirming || paletteOpen || timeUp) {
                return;
            }
            const target = event.target;
            if (target instanceof HTMLTextAreaElement || (target instanceof HTMLElement && target.isContentEditable)) {
                return;
            }
            const onRadio = target instanceof HTMLInputElement && target.type === 'radio';
            const onCheckbox = target instanceof HTMLInputElement && target.type === 'checkbox';
            if (target instanceof HTMLInputElement && !onRadio && !onCheckbox) {
                return;
            }
            // Câu đúng sai chọn bằng nút Đúng / Sai, phím chữ cái không dùng.
            const action = keyAction(event, question.type === 'TRUE_FALSE' ? 0 : question.options.length);
            if (action === null || (onRadio && action.kind === 'move')) {
                return;
            }
            event.preventDefault();
            if (action.kind === 'pick' && question.type === 'MULTIPLE_CHOICE') {
                toggle(question.questionId, current + 1, action.option);
            } else if (action.kind === 'pick') {
                pick(question.questionId, current + 1, action.option);
            } else {
                setCurrent((index) => Math.min(total - 1, Math.max(0, index + action.delta)));
            }
        }
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    });

    // Đóng tab hay bấm quay lại khi đang làm thì trình duyệt hỏi lại. Đáp án đã lưu, nhưng đồng hồ vẫn chạy.
    useEffect(() => {
        if (timeUp) {
            return undefined;
        }
        function onBeforeUnload(event: BeforeUnloadEvent): void {
            event.preventDefault();
        }
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [timeUp]);

    const unansweredIndexes = questions.flatMap((q, index) => (isAnswered(answers[q.questionId]) ? [] : [index]));
    /** Câu đúng sai còn ý chưa chọn; ý bỏ trống không có điểm nên nhắc riêng khi nộp (ADR-0034). */
    const partialIndexes = questions.flatMap((q, index) => (answerState(answers[q.questionId]) === 'partial' ? [index] : []));
    const hasTrueFalse = questions.some((q) => q.type === 'TRUE_FALSE');
    // Phần của đề suy ra từ loại câu (ADR-0034); đề một loại câu thì không hiện phần.
    const parts = splitParts(questions);
    const currentPart = partOf(parts, current);
    const flaggedIndexes = questions.flatMap((q, index) => (flags.has(q.questionId) ? [index] : []));
    const needsReview = unansweredIndexes.length + partialIndexes.length + flaggedIndexes.length > 0;
    const flagged = flags.has(question.questionId);
    const failedList = Object.values(failedSaves).sort((a, b) => a.position - b.position);
    const hasFailedSaves = failedList.length > 0;
    const failedPositions = failedList.map((item) => item.position).join(', ');
    const isSaving = inFlightCount > 0;
    const saveIsError = (hasFailedSaves && !timeUp) || (timeUp && submit.isError);
    const saveText = timeUp
        ? (submit.isError ? 'Hết giờ, chưa nộp được bài.' : 'Hết giờ, đang chốt bài…')
        : hasFailedSaves ? `Chưa lưu được câu ${failedPositions}. Kiểm tra mạng rồi thử lại.`
        : isSaving ? 'Đang lưu…'
        : lastSavedAt !== null ? `Đã lưu lúc ${formatTimeOfDay(lastSavedAt)}`
            // Chưa lưu câu nào thì để trống: header chỉ báo trạng thái lưu thật, không nhắc cách lưu.
            : '';

    function openConfirm(): void {
        if (!submit.isPending) {
            submit.reset();
            setConfirming(true);
        }
    }

    const isLast = current === total - 1;
    const allAnswered = left === 0;

    // Trạng thái lưu ngay dưới ô trả lời ngắn, để học sinh không phải nhìn lên header. Đọc ref trong lúc render được
    // vì mỗi lần gõ, bắt đầu hay xong một lần lưu đều đổi state và vẽ lại.
    const textValue = typeof answers[question.questionId] === 'string' ? answers[question.questionId] as string : '';
    const textState = failedSaves[question.questionId] !== undefined ? 'failed'
        : pendingText.current?.questionId === question.questionId || (queuedCount.current[question.questionId] ?? 0) > 0
            ? 'saving'
            : textValue !== '' && textValue === (sentText.current[question.questionId] ?? '') ? 'saved'
                : 'idle';
    const textStateLabel = {
        failed: 'Chưa lưu được, kiểm tra mạng',
        saving: 'Đang lưu…',
        saved: 'Đã lưu',
        idle: 'Tự lưu khi bạn ngừng gõ',
    }[textState];

    const paletteContent = (onSelect: (index: number) => void) => (
        <>
            <nav aria-label="Danh sách câu" className={styles.palette}>
                {questions.map((q, index) => {
                    const part = parts.length > 1 ? parts.find((p) => p.first === index) : undefined;
                    const state = answerState(answers[q.questionId]);
                    const here = index === current;
                    const isFlagged = flags.has(q.questionId);
                    const cls = [
                        state === 'done' ? styles.cellAnswered : state === 'partial' ? styles.cellPartial : styles.cell,
                        here ? styles.cellCurrent : '',
                        isFlagged ? styles.cellFlagged : '',
                    ].join(' ');
                    const cell = (
                        <button
                            key={q.questionId}
                            type="button"
                            className={cls}
                            aria-label={`Câu ${index + 1}, ${
                                state === 'done' ? 'đã trả lời' : state === 'partial' ? 'còn ý chưa chọn' : 'chưa trả lời'
                            }${isFlagged ? ', đánh dấu xem lại' : ''}`}
                            aria-current={here ? 'true' : undefined}
                            onClick={() => onSelect(index)}
                        >
                            {index + 1}
                        </button>
                    );
                    if (part === undefined) {
                        return cell;
                    }
                    return [
                        <div key={`part-${index}`} className={styles.paletteGroup} title={part.title}>
                            {part.label}
                            <span className={styles.paletteGroupTitle}>{part.title}</span>
                        </div>,
                        cell,
                    ];
                })}
            </nav>
            <div className={styles.legend}>
                <div><span aria-hidden="true" className={styles.swatchAnswered} />Đã trả lời</div>
                {hasTrueFalse && (
                    <div><span aria-hidden="true" className={styles.swatchPartial} />Còn ý chưa chọn</div>
                )}
                <div><span aria-hidden="true" className={styles.swatch} />Chưa trả lời</div>
                <div><span aria-hidden="true" className={styles.swatchCurrent} />Câu đang xem</div>
                <div><span aria-hidden="true" className={styles.swatchFlagged} />Đánh dấu xem lại</div>
            </div>
        </>
    );

    return (
        <div className={styles.examPage}>
            <header className={styles.examHeader}>
                <div className={styles.examHeaderInner}>
                    <span className={styles.examBrand}><BrandLogo size="sm" /></span>
                    <div className={styles.examTitleBox}>
                        <h1 className={styles.examTitle}>{attempt.title}</h1>
                        <div className={styles.saveRow}>
                            <div
                                role={saveIsError ? 'alert' : 'status'}
                                className={saveIsError ? styles.saveError : styles.saveStatus}
                            >
                                {saveText}
                            </div>
                            {hasFailedSaves && !timeUp && (
                                <button
                                    type="button"
                                    className={styles.retrySaveButton}
                                    onClick={() => void retryFailedSaves()}
                                >
                                    Thử lưu lại
                                </button>
                            )}
                        </div>
                    </div>
                    <div className={styles.examActions}>
                        {user !== null && (
                            <div className={styles.student} title={user.fullName}>
                                <span aria-hidden="true" className={styles.studentAvatar}>{initials(user.fullName)}</span>
                                <span className={styles.studentName}>{user.fullName}</span>
                            </div>
                        )}
                        <Button
                            className={styles.mobilePaletteButton}
                            icon={<UnorderedListOutlined />}
                            disabled={blocked}
                            onClick={() => setPaletteOpen(true)}
                        >
                            Danh sách câu
                        </Button>
                        <div className={remaining < 60_000 ? styles.timerDanger : remaining < WARN_MS ? styles.timerWarn : styles.timer}>
                            <ClockCircleOutlined aria-hidden="true" className={styles.timerIcon} />
                            <span className={styles.timerLabel}>{remaining < 60_000 ? 'Sắp hết giờ' : 'Còn lại'}</span>
                            <span
                                role="timer"
                                className={styles.time}
                                aria-label={`Còn lại ${formatClock(remaining)}`}
                            >
                                {formatClock(remaining)}
                            </span>
                        </div>
                        <span className={styles.srOnly} aria-live="polite">{timerAnnouncement}</span>
                        {/* Nút nộp luôn nổi màu cam để dễ thấy, khác màu với "Câu tiếp"; làm hết câu thì có dấu tích. */}
                        <Button
                            type="primary"
                            icon={allAnswered ? <CheckOutlined /> : <SendOutlined />}
                            className={styles.submitButton}
                            loading={submit.isPending}
                            disabled={timeUp || blocked}
                            onClick={openConfirm}
                        >
                            Nộp bài
                        </Button>
                    </div>
                </div>
                <div className={styles.headerProgress} aria-hidden="true">
                    <div className={styles.headerProgressBar} style={{ width: `${progressPct}%` }} />
                </div>
            </header>

            {timeUp && submit.error !== null && (
                <div className={styles.submitErrorBanner}>
                    <Alert
                        role="alert"
                        type="error"
                        showIcon
                        title="Hết giờ nhưng chưa nộp được bài"
                        description={submit.error.message}
                        action={(
                            <Button
                                type="primary"
                                danger
                                size="small"
                                loading={submit.isPending}
                                onClick={() => submit.mutate('timeout')}
                            >
                                Thử nộp lại
                            </Button>
                        )}
                    />
                </div>
            )}

            {warning && (
                <div role="alert" className={styles.warning}>
                    <div className={styles.warningInner}>
                        <div><strong>Bạn vừa rời màn hình làm bài.</strong> Giáo viên nhìn thấy việc này. Hãy ở lại trang này tới khi nộp bài.</div>
                        <button type="button" className={styles.warningButton} onClick={() => setWarning(false)}>Đã hiểu</button>
                    </div>
                </div>
            )}

            {/* Che thì bỏ hẳn đề khỏi trang, không chỉ phủ lên; đáp án nằm ở state nên vào lại vẫn còn. */}
            {blocked ? <FullscreenGate /> : (
                <div className={styles.examBody}>
                    <main className={styles.questionColumn}>
                        <div className={styles.questionCard}>
                            <div className={styles.questionHead}>
                                {currentPart !== undefined && (
                                    <p className={styles.partBanner}>
                                        <strong>{currentPart.label}</strong> · {currentPart.title}
                                        <span className={styles.partRange}>
                                            Câu {currentPart.first + 1}{currentPart.last > currentPart.first && `–${currentPart.last + 1}`}
                                        </span>
                                    </p>
                                )}
                                <div className={styles.questionTop}>
                                    <div className={styles.questionTitle}>
                                        <h2 className={styles.questionNumber}>Câu {current + 1}</h2>
                                        {question.difficulty !== null && (
                                            <span className={styles[`level${question.difficulty}`]}>
                                                <span className={styles.srOnly}>Mức độ: </span>
                                                {DIFFICULTY_LABELS[question.difficulty]}
                                            </span>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        className={flagged ? styles.flagOn : styles.flagOff}
                                        aria-pressed={flagged}
                                        onClick={() => toggleFlag(question.questionId)}
                                    >
                                        {flagged ? <FlagFilled aria-hidden="true" /> : <FlagOutlined aria-hidden="true" />}
                                        <span>{flagged ? 'Đã đánh dấu xem lại' : 'Đánh dấu xem lại'}</span>
                                    </button>
                                </div>
                            </div>
                            <div className={styles[`layout_${questionLayout(question)}`]}>
                                <div className={styles.questionPrompt}>
                                    <p id="question" className={styles.questionContent}><MathText text={question.content} /></p>
                                    <QuestionImage url={question.imageUrl} alt={`Hình của câu ${current + 1}`} />
                                </div>
                                <div className={styles.questionAnswer}>
                                    {question.type === 'SHORT_ANSWER' ? (
                                        <div className={styles.shortAnswerBox}>
                                            <label htmlFor={`short-answer-${question.questionId}`} className={styles.shortAnswerLabel}>
                                                Câu trả lời của bạn
                                            </label>
                                            <Input
                                                id={`short-answer-${question.questionId}`}
                                                key={question.questionId}
                                                size="large"
                                                aria-labelledby="question"
                                                placeholder="Nhập đáp án ngắn gọn"
                                                maxLength={MAX_TEXT_ANSWER}
                                                autoComplete="off"
                                                spellCheck={false}
                                                aria-describedby="text-answer-meta"
                                                disabled={timeUp}
                                                value={textValue}
                                                onChange={(event) => typeAnswer(question.questionId, current + 1, event.target.value)}
                                                onBlur={() => flushText(current)}
                                                onPressEnter={() => flushText(current)}
                                            />
                                            <div id="text-answer-meta" className={styles.textMeta}>
                                                <span className={
                                                    textState === 'failed'
                                                        ? styles.textMetaError
                                                        : textState === 'saved'
                                                            ? styles.textMetaSaved
                                                            : undefined
                                                }
                                                >
                                                    {textState === 'saved' && <CheckOutlined aria-hidden="true" />} {textStateLabel}
                                                </span>
                                                <span className={styles.textCount}>{textValue.length}/{MAX_TEXT_ANSWER} ký tự</span>
                                            </div>
                                        </div>
                                    ) : question.type === 'TRUE_FALSE' ? (
                                        <div aria-labelledby="question" aria-describedby="true-false-hint" role="group" className={styles.options}>
                                            <p id="true-false-hint" className={styles.multipleHint}>
                                                Chọn Đúng hoặc Sai cho từng ý. Ý bỏ trống không có điểm, các ý đã chọn vẫn được chấm. Bấm lại lựa chọn để bỏ chọn.
                                            </p>
                                            <TrueFalseInput
                                                statements={question.options}
                                                imageUrls={question.optionImageUrls}
                                                value={(() => {
                                                    const value = answers[question.questionId];
                                                    return isTrueFalseValue(value) ? value.trueFalse : null;
                                                })()}
                                                disabled={timeUp}
                                                onChoose={(index, flag) => chooseTrueFalse(question.questionId, current + 1, index, flag)}
                                            />
                                        </div>
                                    ) : question.type === 'MULTIPLE_CHOICE' ? (
                                        <div role="group" aria-labelledby="question" aria-describedby="multiple-hint" className={styles.options}>
                                            <p id="multiple-hint" className={styles.multipleHint}>
                                                Chọn tất cả đáp án đúng. Phải chọn đúng hết mới được điểm.
                                            </p>
                                            {question.options.map((option, index) => {
                                                const value = answers[question.questionId];
                                                const checked = Array.isArray(value) && value.includes(index);
                                                return (
                                                    <label key={index} className={checked ? styles.optionChecked : styles.option}>
                                                        <input
                                                            type="checkbox"
                                                            className={styles.optionInput}
                                                            checked={checked}
                                                            disabled={timeUp}
                                                            onChange={() => toggle(question.questionId, current + 1, index)}
                                                        />
                                                        <span aria-hidden="true" className={styles.optionLetter}>{LETTERS[index]}</span>
                                                        <span className={styles.optionText}>
                                                            <MathText text={option} />
                                                            <OptionImage
                                                                url={question.optionImageUrls?.[index] ?? null}
                                                                alt={`Hình của lựa chọn ${LETTERS[index]}`}
                                                            />
                                                        </span>
                                                        {checked && <CheckOutlined aria-hidden="true" className={styles.optionCheck} />}
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div role="radiogroup" aria-labelledby="question" className={styles.options}>
                                            {question.options.map((option, index) => {
                                                const checked = answers[question.questionId] === index;
                                                return (
                                                    <label key={index} className={checked ? styles.optionChecked : styles.option}>
                                                        <input
                                                            type="radio"
                                                            className={styles.optionInput}
                                                            name={`answer-${question.questionId}`}
                                                            checked={checked}
                                                            disabled={timeUp}
                                                            onChange={() => pick(question.questionId, current + 1, index)}
                                                        />
                                                        <span aria-hidden="true" className={styles.optionLetter}>{LETTERS[index]}</span>
                                                        <span className={styles.optionText}>
                                                            <MathText text={option} />
                                                            <OptionImage
                                                                url={question.optionImageUrls?.[index] ?? null}
                                                                alt={`Hình của lựa chọn ${LETTERS[index]}`}
                                                            />
                                                        </span>
                                                        {checked && <CheckOutlined aria-hidden="true" className={styles.optionCheck} />}
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                        <div className={styles.navButtons}>
                            <Button icon={<LeftOutlined />} disabled={current === 0} onClick={() => setCurrent(current - 1)}>
                                Câu trước
                            </Button>
                            {/* Câu cuối: không để nút mờ thành ngõ cụt mà dẫn sang bước xem lại và nộp. */}
                            {isLast ? (
                                <Button type="primary" disabled={timeUp} loading={submit.isPending} onClick={openConfirm}>
                                    Xem lại và nộp bài
                                </Button>
                            ) : (
                                <Button
                                    type={allAnswered ? 'default' : 'primary'}
                                    icon={<RightOutlined />}
                                    iconPlacement="end"
                                    onClick={() => setCurrent(current + 1)}
                                >
                                    Câu tiếp
                                </Button>
                            )}
                        </div>
                        <p className={styles.keyHint}>
                            {question.options.length > 0 && question.type !== 'TRUE_FALSE' ? (
                                <>
                                    Phím tắt: <kbd>A</kbd>–<kbd>{LETTERS[question.options.length - 1]}</kbd>{' '}
                                    {question.type === 'MULTIPLE_CHOICE' ? 'chọn hoặc bỏ chọn đáp án' : 'chọn đáp án'},{' '}
                                    <kbd>←</kbd> <kbd>→</kbd> chuyển câu.
                                </>
                            ) : (
                                <>Phím tắt: <kbd>←</kbd> <kbd>→</kbd> chuyển câu khi không gõ trong ô trả lời.</>
                            )}
                        </p>
                    </main>

                    <aside className={styles.palettePanel}>
                        <div className={styles.paletteHead}>
                            <h2 className={styles.paletteTitle}>Danh sách câu</h2>
                            <div className={styles.paletteProgress}>Đã làm <strong>{done}/{total}</strong></div>
                        </div>
                        {paletteContent(setCurrent)}
                    </aside>
                </div>
            )}

            <Drawer
                title="Danh sách câu"
                extra={<span className={styles.paletteProgress}>Đã làm <strong>{done}/{total}</strong></span>}
                placement="bottom"
                height="auto"
                open={paletteOpen && !blocked}
                onClose={() => setPaletteOpen(false)}
            >
                <div className={styles.drawerPalette}>
                    {paletteContent(goTo)}
                </div>
            </Drawer>

            <Modal
                open={confirming && !blocked}
                title={<span className={styles.dialogTitle}>Nộp bài?</span>}
                closable={!submit.isPending}
                maskClosable={!submit.isPending}
                keyboard={!submit.isPending}
                cancelButtonProps={{ disabled: submit.isPending }}
                onCancel={() => {
                    if (submit.isPending) {
                        return;
                    }
                    if (!timeUp) {
                        submit.reset();
                    }
                    setConfirming(false);
                }}
                footer={(
                    <div className={styles.dialogButtons}>
                        <Button
                            disabled={submit.isPending}
                            onClick={() => {
                                if (submit.isPending) {
                                    return;
                                }
                                if (!timeUp) {
                                    submit.reset();
                                }
                                setConfirming(false);
                            }}
                        >
                            Làm tiếp
                        </Button>
                        <Button type="primary" className={styles.submitButton} loading={submit.isPending} onClick={() => submit.mutate('manual')}>
                            Nộp bài
                        </Button>
                    </div>
                )}
            >
                <div className={styles.dialogProgress}>
                    <div>Đã làm <strong>{done}/{total}</strong> câu</div>
                    <div className={styles.dialogProgressTrack} aria-hidden="true">
                        <div className={styles.dialogProgressBar} style={{ width: `${progressPct}%` }} />
                    </div>
                    {needsReview
                        ? <p className={styles.dialogHint}>Bấm vào số câu để quay lại làm.</p>
                        : <p className={styles.dialogComplete}>Bạn đã trả lời đủ các câu.</p>}
                </div>
                <JumpList title="Chưa trả lời" indexes={unansweredIndexes} disabled={submit.isPending} onJump={goTo} />
                <JumpList
                    title="Đúng sai còn ý bỏ trống"
                    note="Ý bỏ trống không có điểm, các ý đã chọn vẫn được chấm."
                    variant="partial"
                    indexes={partialIndexes}
                    disabled={submit.isPending}
                    onJump={goTo}
                />
                <JumpList title="Đánh dấu xem lại" variant="flagged" indexes={flaggedIndexes} disabled={submit.isPending} onJump={goTo} />
                <p className={styles.dialogFinal}>Nộp bài rồi sẽ không sửa đáp án được nữa.</p>
                {submit.error !== null && <p role="alert" className={styles.saveError}>{submit.error.message}</p>}
            </Modal>
        </div>
    );
}

const JUMP_CELL_CLASS = {
    default: styles.jumpCell,
    partial: styles.jumpCellPartial,
    flagged: styles.jumpCellFlagged,
};

/** Các số câu bấm được để quay lại câu đó, kèm tổng số câu ở tiêu đề; không có câu nào thì không hiện. */
function JumpList({
    title,
    note,
    variant = 'default',
    indexes,
    disabled = false,
    onJump,
}: {
    title: string;
    note?: string;
    variant?: keyof typeof JUMP_CELL_CLASS;
    indexes: number[];
    disabled?: boolean;
    onJump: (index: number) => void;
}) {
    if (indexes.length === 0) {
        return null;
    }
    return (
        <div className={styles.jumpList}>
            <div className={styles.jumpTitle}>{title} <span className={styles.jumpCount}>{indexes.length} câu</span></div>
            {note !== undefined && <p className={styles.jumpNote}>{note}</p>}
            <div className={styles.jumpCells}>
                {indexes.map((index) => (
                    <button
                        key={index}
                        type="button"
                        disabled={disabled}
                        className={JUMP_CELL_CLASS[variant]}
                        aria-label={`Quay lại câu ${index + 1}`}
                        onClick={() => onJump(index)}
                    >
                        {index + 1}
                    </button>
                ))}
            </div>
        </div>
    );
}
