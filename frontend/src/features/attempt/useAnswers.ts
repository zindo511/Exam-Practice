import { useEffect, useReducer, useRef } from 'react';
import { ApiError } from '../../shared/http';
import { FINISHED_CODES, saveAnswer, type AnswerValue, type AttemptQuestion } from './api';

/** Ngừng gõ bao lâu thì lưu đáp án của câu trả lời ngắn. */
const TEXT_SAVE_DELAY_MS = 800;

/** Bao lâu một lần thì gửi những gì chưa lên server: câu lưu lỗi, chữ đang gõ liên tục chưa kịp lưu. */
export const AUTOSAVE_MS = 10_000;

/** Mọi record đều theo `questionId`. */
export type AnswersState = {
    answers: Record<number, AnswerValue>;
    /** Text gửi đi gần nhất của câu trả lời ngắn; khác với `answers` là đang có chữ chưa gửi. */
    sentText: Record<number, string>;
    /** Số lần lưu đang chờ của từng câu. */
    queued: Record<number, number>;
    /** Câu có lần lưu gần nhất bị lỗi. */
    failed: Record<number, true>;
    lastSavedAt: Date | null;
};

export type AnswersAction =
    /** `answer` là `undefined` khi câu trở về bỏ trống. */
    | { type: 'answered'; questionId: number; answer: AnswerValue | undefined }
    | { type: 'saveQueued'; questionId: number; answer: AnswerValue }
    | { type: 'saved'; questionId: number; at: Date }
    | { type: 'saveFailed'; questionId: number }
    /** Bài đã kết thúc nên server không nhận nữa; không coi là lỗi để thử lại. */
    | { type: 'saveRejected'; questionId: number };

function without<T>(record: Record<number, T>, key: number): Record<number, T> {
    const next = { ...record };
    delete next[key];
    return next;
}

export function answersReducer(state: AnswersState, action: AnswersAction): AnswersState {
    const id = action.questionId;
    if (action.type === 'answered') {
        return {
            ...state,
            answers: action.answer === undefined ? without(state.answers, id) : { ...state.answers, [id]: action.answer },
        };
    }
    if (action.type === 'saveQueued') {
        return {
            ...state,
            queued: { ...state.queued, [id]: (state.queued[id] ?? 0) + 1 },
            sentText: typeof action.answer === 'string' ? { ...state.sentText, [id]: action.answer } : state.sentText,
        };
    }
    const waiting = (state.queued[id] ?? 1) - 1;
    return {
        ...state,
        queued: waiting > 0 ? { ...state.queued, [id]: waiting } : without(state.queued, id),
        failed: action.type === 'saveFailed' ? { ...state.failed, [id]: true } : without(state.failed, id),
        lastSavedAt: action.type === 'saved' ? action.at : state.lastSavedAt,
    };
}

/** Đáp án server đang giữ; mở lại hay F5 trang thì làm tiếp từ đây. */
export function initialAnswers(questions: AttemptQuestion[]): AnswersState {
    const state: AnswersState = { answers: {}, sentText: {}, queued: {}, failed: {}, lastSavedAt: null };
    for (const q of questions) {
        if (q.selectedOption !== null) {
            state.answers[q.questionId] = q.selectedOption;
        } else if (q.selectedOptions !== null && q.selectedOptions.length > 0) {
            state.answers[q.questionId] = q.selectedOptions;
        } else if (q.trueFalse !== null) {
            state.answers[q.questionId] = { trueFalse: q.trueFalse };
        } else if (q.textAnswer !== null) {
            state.answers[q.questionId] = q.textAnswer;
            state.sentText[q.questionId] = q.textAnswer;
        }
    }
    return state;
}

function hasUnsentText(state: AnswersState, questionId: number): boolean {
    const answer = state.answers[questionId];
    return typeof answer === 'string' && answer !== (state.sentText[questionId] ?? '');
}

/** Trạng thái lưu của một câu, để hiện dưới ô trả lời ngắn. */
export function saveStateOf(state: AnswersState, questionId: number): 'failed' | 'saving' | 'saved' | 'idle' {
    if (state.failed[questionId]) {
        return 'failed';
    }
    if (hasUnsentText(state, questionId) || state.queued[questionId] !== undefined) {
        return 'saving';
    }
    const answer = state.answers[questionId];
    return answer === undefined || answer === '' ? 'idle' : 'saved';
}

/**
 * Đáp án của bài đang làm và việc lưu lên server. Chọn là lưu ngay, gõ thì lưu khi ngừng gõ; những gì chưa lên được
 * server thì tự gửi lại mỗi `AUTOSAVE_MS`, khi có mạng trở lại và khi rời trang.
 *
 * @param active còn giờ làm bài không; hết giờ thì ngừng tự lưu, việc nộp bài lo phần còn lại
 * @param onFinished gọi khi server báo bài đã kết thúc
 */
export function useAnswers(attemptId: number, questions: AttemptQuestion[], active: boolean, onFinished: () => void) {
    const [state, dispatch] = useReducer(answersReducer, questions, initialAnswers);
    // Bản mới nhất, để hàng đợi lưu và các listener đọc được ngay mà không phải chờ vẽ lại.
    const latest = useRef(state);
    // Lưu lần lượt, để lần chọn sau không bị lần chọn trước ghi đè khi request về không theo thứ tự.
    const saves = useRef<Promise<void>>(Promise.resolve());
    const typing = useRef<number | undefined>(undefined);

    function apply(action: AnswersAction): void {
        latest.current = answersReducer(latest.current, action);
        dispatch(action);
    }

    function enqueue(questionId: number, answer: AnswerValue): void {
        apply({ type: 'saveQueued', questionId, answer });
        saves.current = saves.current.then(() => saveAnswer(attemptId, questionId, answer)).then(
            () => apply({ type: 'saved', questionId, at: new Date() }),
            (error: unknown) => {
                if (error instanceof ApiError && FINISHED_CODES.includes(error.code)) {
                    apply({ type: 'saveRejected', questionId });
                    onFinished();
                } else {
                    apply({ type: 'saveFailed', questionId });
                }
            },
        );
    }

    /** Chọn đáp án thì lưu ngay. `answer` rỗng (câu nhiều đáp án bỏ chọn hết) là câu trở về bỏ trống. */
    function choose(questionId: number, answer: Exclude<AnswerValue, string>): void {
        const same = typeof answer === 'number' && latest.current.answers[questionId] === answer;
        if (same && (!latest.current.failed[questionId] || latest.current.queued[questionId] !== undefined)) {
            return;
        }
        const empty = Array.isArray(answer) && answer.length === 0;
        apply({ type: 'answered', questionId, answer: empty ? undefined : answer });
        enqueue(questionId, answer);
    }

    function type(questionId: number, text: string): void {
        apply({ type: 'answered', questionId, answer: text });
        window.clearTimeout(typing.current);
        typing.current = window.setTimeout(flush, TEXT_SAVE_DELAY_MS);
    }

    /** Gửi ngay chữ chưa gửi và các câu lưu lỗi; không có gì thì không làm gì. Chỉ đọc ref nên gọi từ đâu cũng đúng. */
    function flush(): void {
        window.clearTimeout(typing.current);
        for (const { questionId } of questions) {
            const { answers, failed, queued } = latest.current;
            const retry = failed[questionId] && queued[questionId] === undefined;
            if (retry || hasUnsentText(latest.current, questionId)) {
                enqueue(questionId, answers[questionId] ?? []);
            }
        }
    }

    async function idle(): Promise<void> {
        let waiting: Promise<void>;
        do {
            waiting = saves.current;
            await waiting;
        } while (waiting !== saves.current);
    }

    /** Lưu nốt mọi thứ trước khi nộp, câu lỗi được thử lại một lần. Trả thứ tự (từ 1) các câu vẫn chưa lưu được. */
    async function settle(): Promise<number[]> {
        flush();
        await idle();
        flush();
        await idle();
        return failedPositions(latest.current);
    }

    function failedPositions({ failed }: AnswersState): number[] {
        return questions.flatMap((q, index) => (failed[q.questionId] ? [index + 1] : []));
    }

    useEffect(() => {
        if (!active) {
            return undefined;
        }
        const onVisibility = () => {
            if (document.visibilityState === 'hidden') {
                flush();
            }
        };
        const timer = window.setInterval(flush, AUTOSAVE_MS);
        window.addEventListener('online', flush);
        // F5 và đóng tab; trên điện thoại chỉ chắc chắn có visibilitychange.
        window.addEventListener('beforeunload', flush);
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener('online', flush);
            window.removeEventListener('beforeunload', flush);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, [attemptId, active]);

    return { state, latest, choose, type, flush, settle, failedPositions: failedPositions(state) };
}
