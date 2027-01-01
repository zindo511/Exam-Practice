import { http } from '../../shared/http';
import type { Difficulty, QuestionType } from '../questions/api';
import type { AttemptStatus } from '../sessions/api';
import { elapsedNow } from './clock';

/**
 * Một câu trong bài làm. `correctOption`, `correctOptions`, `correctFlags`, `acceptedAnswers`, `correct` và điểm của
 * câu chỉ có khi `answersRevealed`. Câu trắc nghiệm dùng `options` và `selectedOption`; câu nhiều đáp án dùng
 * `options` và `selectedOptions` (ADR-0033); câu đúng sai dùng `options` (4 ý) và `trueFalse` (ADR-0034); câu trả
 * lời ngắn dùng `textAnswer` (ADR-0025). Vị trí lựa chọn là vị trí hiển thị.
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
    /** Đúng sai đã chọn cho 4 ý, `null` là ý chưa chọn; cả câu `null` nếu chưa trả lời. */
    trueFalse: (boolean | null)[] | null;
    correctFlags: boolean[] | null;
    acceptedAnswers: string[] | null;
    /** Điểm đạt và điểm tối đa của câu theo thang của kỳ thi (ADR-0034); chỉ có khi `answersRevealed`. */
    earnedPoints: number | null;
    maxPoints: number | null;
    /** Lời giải / giải thích đáp án; chỉ có khi `answersRevealed` và câu có lời giải. */
    explanation: string | null;
    /** Câu đúng sai chỉ `true` khi đúng cả 4 ý. */
    correct: boolean | null;
    /** Câu đã hủy, tính đúng cho mọi bài (ADR-0027); luôn `false` khi bài còn đang làm. */
    voided: boolean;
    /** Mức độ của câu lúc mở kỳ thi (ADR-0035); `null` nếu câu chưa phân loại. */
    difficulty: Difficulty | null;
    /** Hình của từng lựa chọn hay từng ý (ADR-0036), cùng thứ tự với `options`; `null` nếu không có hình nào. */
    optionImageUrls: (string | null)[] | null;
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

/** Bài làm kèm lúc trình duyệt nhận được (theo `elapsedNow()`, không phải giờ máy), để so với `serverTime`. */
export type ReceivedAttempt = Attempt & { receivedAt: number };

export async function getAttempt(id: number): Promise<ReceivedAttempt> {
    const attempt = await http.get<Attempt>(`/api/exam/attempts/${id}`);
    return { ...attempt, receivedAt: elapsedNow() };
}

/**
 * Lưu hoặc đổi đáp án một câu: số là lựa chọn của câu trắc nghiệm, mảng là các lựa chọn của câu nhiều đáp án (mảng
 * rỗng là xóa đáp án), `{ trueFalse }` là đúng sai của 4 ý (toàn `null` là xóa đáp án), chuỗi là đáp án gõ của câu
 * trả lời ngắn (chuỗi rỗng là xóa đáp án). Bài đã kết thúc báo `ATTEMPT_ALREADY_SUBMITTED`, `ATTEMPT_EXPIRED` hoặc
 * `ATTEMPT_LOCKED`. Dùng `keepalive` để lần lưu ngay lúc F5 hay đóng tab không bị hủy.
 */
export function saveAnswer(attemptId: number, questionId: number, answer: AnswerValue): Promise<void> {
    let body;
    if (typeof answer === 'number') {
        body = { selectedOption: answer };
    } else if (typeof answer === 'string') {
        body = { textAnswer: answer };
    } else if (Array.isArray(answer)) {
        body = { selectedOptions: answer };
    } else {
        body = { trueFalse: answer.trueFalse };
    }
    return http.put(`/api/exam/attempts/${attemptId}/answers/${questionId}`, body, { keepalive: true });
}

/** Đáp án câu đúng sai: `true` / `false` cho từng ý theo thứ tự, `null` là ý chưa chọn (ADR-0034). */
export type TrueFalseValue = { trueFalse: (boolean | null)[] };

/** Đáp án của một câu: lựa chọn, các lựa chọn (câu nhiều đáp án), đúng sai từng ý, hoặc text. */
export type AnswerValue = number | number[] | TrueFalseValue | string;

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
