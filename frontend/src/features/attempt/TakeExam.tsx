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
import { saveStateOf, useAnswers } from './useAnswers';

const LETTERS = 'ABCDEF';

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

/** Bật hoặc tắt một lựa chọn của câu nhiều đáp án (ADR-0033); kết quả đã sắp xếp. */
function toggleOption(value: AnswerValue | undefined, option: number): number[] {
    const chosen = Array.isArray(value) ? value : [];
    return chosen.includes(option)
        ? chosen.filter((o) => o !== option)
        : [...chosen, option].sort((a, b) => a - b);
}

/**
 * Màn làm bài: một câu mỗi lần, chọn là lưu ngay; câu trả lời ngắn lưu khi ngừng gõ, rời ô hoặc chuyển câu.
 * Việc giữ và lưu đáp án nằm ở `useAnswers`. `attempt` được tải lại định kỳ để cập nhật hạn chót; đáp án trên màn
 * hình là của học sinh, không bị ghi đè khi tải lại.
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
    const [warning, setWarning] = useState(false);
    const [fullscreen, setFullscreen] = useState(() => !fullscreenSupported() || isFullscreen());
    // Đọc lại mỗi lần tải bài làm (15 giây); giáo viên bật hay tắt giữa giờ thì các effect dưới tự chạy lại.
    const proctored = attempt.proctored;
    /** Có giám sát mà chưa toàn màn hình thì che đề; trình duyệt không hỗ trợ (iPhone) thì không che (ADR-0022). */
    const blocked = proctored && !fullscreen;
    const [confirming, setConfirming] = useState(false);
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

    const [now, setNow] = useState(elapsedNow);
    const remaining = remainingMs(attempt.deadline, attempt.serverTime, attempt.receivedAt, now);
    const timeUp = remaining === 0;

    const saving = useAnswers(attempt.id, questions, !timeUp, reloadAttempt);
    const { answers, lastSavedAt } = saving.state;

    /** Câu nhiều đáp án: mỗi lần bấm là lưu cả danh sách lựa chọn. */
    function toggle(questionId: number, option: number): void {
        saving.choose(questionId, toggleOption(saving.latest.current.answers[questionId], option));
    }

    /** Câu đúng sai: mỗi lần bấm là lưu cả 4 ý; bỏ chọn hết thì gửi toàn `null`, backend xóa đáp án. */
    function chooseTrueFalse(questionId: number, index: number, flag: boolean): void {
        saving.choose(questionId, chooseStatement(saving.latest.current.answers[questionId], index, flag));
    }

    // Chuyển câu (bằng nút, phím hay danh sách câu) hoặc rời màn làm bài thì lưu ngay câu vừa gõ.
    useEffect(() => () => saving.flush(), [current]);

    const submit = useMutation({
        mutationFn: async (mode: 'manual' | 'timeout') => {
            const unsaved = await saving.settle();
            if (mode === 'manual' && unsaved.length > 0) {
                throw new Error(
                    `Chưa lưu được câu ${unsaved.join(', ')}. Vui lòng kiểm tra mạng rồi thử lại trước khi nộp bài.`,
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
                toggle(question.questionId, action.option);
            } else if (action.kind === 'pick') {
                saving.choose(question.questionId, action.option);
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
    const hasFailedSaves = saving.failedPositions.length > 0;
    const isSaving = Object.keys(saving.state.queued).length > 0;
    const saveIsError = (hasFailedSaves && !timeUp) || (timeUp && submit.isError);
    const saveText = timeUp
        ? (submit.isError ? 'Hết giờ, chưa nộp được bài.' : 'Hết giờ, đang chốt bài…')
        : hasFailedSaves ? `Chưa lưu được câu ${saving.failedPositions.join(', ')}. Hệ thống đang tự thử lại, hãy kiểm tra mạng.`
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

    // Trạng thái lưu ngay dưới ô trả lời ngắn, để học sinh không phải nhìn lên header.
    const currentAnswer = answers[question.questionId];
    const textValue = typeof currentAnswer === 'string' ? currentAnswer : '';
    const textState = saveStateOf(saving.state, question.questionId);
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
                                    onClick={() => saving.flush()}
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
                                                onChange={(event) => saving.type(question.questionId, event.target.value)}
                                                onBlur={saving.flush}
                                                onPressEnter={saving.flush}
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
                                                onChoose={(index, flag) => chooseTrueFalse(question.questionId, index, flag)}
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
                                                            onChange={() => toggle(question.questionId, index)}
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
                                                            onChange={() => saving.choose(question.questionId, index)}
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
