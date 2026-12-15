import { http } from '../../shared/http';
import type { QuestionType } from '../questions/api';
import type { AttemptStatus } from '../sessions/api';

/**
 * Một câu trong bài làm. `correctOption`, `correctOptions`, `acceptedAnswers` và `correct` chỉ có khi
 * `answersRevealed`. Câu trắc nghiệm dùng `options` và `selectedOption`; câu nhiều đáp án dùng `options` và
 * `selectedOptions` (ADR-0033); câu trả lời ngắn dùng `textAnswer` (ADR-0025). Vị trí lựa chọn là vị trí hiển thị.
 */
export type AttemptQuestion = {
    questionId: number;
    position: number;
    type: QuestionType;
    content: string;
    /** `null` nếu câu không có ảnh. */
    imageUrl: string | null;
    options: string[];
    selectedOption: number | null;
    textAnswer: string | null;
    correctOption: number | null;
    /** Các lựa chọn đã lưu của câu nhiều đáp án; `null` nếu chưa trả lời. */
    selectedOptions: number[] | null;
    correctOptions: number[] | null;
    acceptedAnswers: string[] | null;
    /** Lời giải / giải thích đáp án; chỉ có khi `answersRevealed` và câu có lời giải. */
    explanation: string | null;
    correct: boolean | null;
    /** Câu đã hủy, tính đúng cho mọi bài (ADR-0027); luôn `false` khi bài còn đang làm. */
    voided: boolean;
};

/**
 * Bài làm của học sinh. Không bao giờ có đáp án đúng khi đang làm. `serverTime` là giờ server lúc trả
 * response, để tính thời gian còn lại không phụ thuộc giờ máy học sinh.
 */
export type Attempt = {
    id: number;
    sessionId: number;
    /** Lần thứ mấy của học sinh trong kỳ thi, từ 1 (ADR-0026). */
    attemptNumber: number;
    title: string;
    /** Có giám sát không; đọc lại mỗi lần tải bài làm để theo kịp khi giáo viên đổi giữa giờ. */
    proctored: boolean;
    status: AttemptStatus;
    startedAt: string;
    deadline: string;
    submittedAt: string | null;
    serverTime: string;
    answeredCount: number;
    totalQuestions: number;
    maxScore: number;
    correctCount: number | null;
    score: number | null;
    answersRevealed: boolean;
    /** Số thứ tự các câu giáo viên đã sửa đáp án hoặc hủy, nên điểm đã được chấm lại; rỗng khi đang làm. */
    adjustedPositions: number[];
    questions: AttemptQuestion[];
};

/** Bài làm kèm lúc trình duyệt nhận được, để so với `serverTime`. */
export type ReceivedAttempt = Attempt & { receivedAt: number };

export async function getAttempt(id: number): Promise<ReceivedAttempt> {
    const attempt = await http.get<Attempt>(`/api/exam/attempts/${id}`);
    return { ...attempt, receivedAt: Date.now() };
}

/**
 * Lưu hoặc đổi đáp án một câu: số là lựa chọn của câu trắc nghiệm, mảng là các lựa chọn của câu nhiều đáp án (mảng
 * rỗng là xóa đáp án), chuỗi là đáp án gõ của câu trả lời ngắn (chuỗi rỗng là xóa đáp án). Bài đã kết thúc báo `ATTEMPT_ALREADY_SUBMITTED`, `ATTEMPT_EXPIRED` hoặc `ATTEMPT_LOCKED`.
 */
export function saveAnswer(attemptId: number, questionId: number, answer: AnswerValue): Promise<void> {
    let body;
    if (typeof answer === 'number') {
        body = { selectedOption: answer };
    } else if (typeof answer === 'string') {
        body = { textAnswer: answer };
    } else {
        body = { selectedOptions: answer };
    }
    return http.put(`/api/exam/attempts/${attemptId}/answers/${questionId}`, body);
}

/** Đáp án của một câu: lựa chọn, các lựa chọn (câu nhiều đáp án) hoặc text. */
export type AnswerValue = number | number[] | string;

export function submitAttempt(attemptId: number): Promise<Attempt> {
    return http.post(`/api/exam/attempts/${attemptId}/submit`);
}

export type BrowserEvent = 'TAB_HIDDEN' | 'TAB_VISIBLE' | 'FULLSCREEN_EXIT' | 'FOCUS_LOST' | 'FOCUS_RETURNED';

/** Báo cho giáo viên; bài đã kết thúc thì backend bỏ qua. */
export function reportEvent(attemptId: number, type: BrowserEvent): Promise<void> {
    return http.post(`/api/proctor/attempts/${attemptId}/events`, { type, occurredAt: new Date().toISOString() });
}

/** Gửi tín hiệu còn kết nối kèm thứ tự câu đang mở (từ 1); tắt giám sát hoặc bài kết thúc thì backend bỏ qua (ADR-0031). */
export function sendHeartbeat(attemptId: number, currentQuestion: number): Promise<void> {
    return http.post(`/api/proctor/attempts/${attemptId}/heartbeat`, { currentQuestion });
}

/** Các mã lỗi cho biết bài đã kết thúc; gặp thì tải lại để chuyển sang màn kết quả. */
export const FINISHED_CODES = ['ATTEMPT_ALREADY_SUBMITTED', 'ATTEMPT_EXPIRED', 'ATTEMPT_LOCKED'];
