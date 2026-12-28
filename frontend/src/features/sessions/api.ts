import { http } from '../../shared/http';
import type { PageResponse } from '../../shared/page';
import type { Difficulty, QuestionType } from '../questions/api';

/** Trạng thái kỳ thi (docs/state-machines.md mục 1). */
export type SessionStatus = 'SCHEDULED' | 'OPEN' | 'CLOSED' | 'CANCELLED';

/** Học sinh được xem gì sau khi bài kết thúc; giáo viên luôn thấy đầy đủ. */
export type ResultVisibility = 'HIDDEN' | 'SCORE' | 'SCORE_AND_ANSWERS';

/** Ai vào được kỳ thi (ADR-0037): ai có mã cũng vào được, hoặc chỉ học sinh của các lớp được giao. Cố định từ lúc tạo. */
export type AccessMode = 'CODE' | 'CLASS';

/** Lớp được giao; `name` là tên lúc giao. */
export type AssignedClass = { id: number; name: string };

/** Trạng thái bài làm (docs/state-machines.md mục 2). Ba trạng thái sau `IN_PROGRESS` đều đã có điểm. */
export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED' | 'LOCKED';

/**
 * Lọc bảng điểm; `NOT_JOINED` là được giao qua lớp mà chưa vào (kỳ thi đã đóng thì là vắng thi, ADR-0037),
 * `NOT_STARTED` là đã vào phòng chờ nhưng chưa làm bài.
 */
export type ResultFilter = 'NOT_JOINED' | 'NOT_STARTED' | AttemptStatus;

/**
 * Kỳ thi, dùng cho cả danh sách và chi tiết. Thời điểm là chuỗi ISO-8601 UTC.
 * `durationMinutes` rỗng tới khi mở; `examUsable` chỉ có ở kỳ thi `SCHEDULED`.
 */
export type Session = {
    id: number;
    examId: number;
    title: string;
    accessCode: string;
    joinOpen: boolean;
    status: SessionStatus;
    resultVisibility: ResultVisibility;
    /** Có giám sát không (ADR-0022); đổi được bất cứ lúc nào. */
    proctored: boolean;
    /** Có đảo thứ tự câu hỏi cho từng bài làm không. */
    shuffleQuestions: boolean;
    /** Có đảo thứ tự đáp án câu trắc nghiệm cho từng bài làm không (không áp dụng cho trả lời ngắn). */
    shuffleOptions: boolean;
    maxScore: number;
    /** Số lần mỗi học sinh được làm bài; 0 là không giới hạn (ADR-0026). Đổi được bất cứ lúc nào. */
    maxAttempts: number;
    startAt: string;
    endAt: string;
    durationMinutes: number | null;
    openedAt: string | null;
    closedAt: string | null;
    createdAt: string;
    examUsable: boolean | null;
    /** Số học sinh đã nhập mã. */
    participantCount: number;
    /** Số học sinh có lần làm mới nhất đã kết thúc (nộp, hết giờ, bị khóa), khớp "Đã xong" của bảng điểm. */
    finishedCount: number;
    accessMode: AccessMode;
    /** Các lớp được giao; rỗng nếu vào bằng mã. */
    classrooms: AssignedClass[];
    /** Số học sinh của lớp đang lọc đã vào trên sĩ số; chỉ có khi lấy danh sách theo lớp, và kỳ thi không bị hủy. */
    classProgress: { assigned: number; joined: number } | null;
};

export type SessionInput = {
    examId: number;
    startAt: string;
    endAt: string;
    resultVisibility: ResultVisibility;
    proctored: boolean;
    shuffleQuestions: boolean;
    shuffleOptions: boolean;
    maxScore: number;
    /** 1–100, 0 là không giới hạn. */
    maxAttempts: number;
    accessMode: AccessMode;
    /** Bắt buộc có lớp khi `CLASS`, phải rỗng khi `CODE`. */
    classroomIds: number[];
};

export type ResultSummary = {
    participantCount: number;
    /** Được giao mà chưa vào, hoặc vắng thi; không tính vào điểm. */
    notJoinedCount: number;
    notStartedCount: number;
    inProgressCount: number;
    finishedCount: number;
    averageScore: number | null;
    highestScore: number | null;
    lowestScore: number | null;
};

/**
 * Một học sinh đã nhập mã; làm nhiều lần thì vẫn một dòng (ADR-0026). Các field bài làm là của lần mới nhất,
 * rỗng nếu chưa làm lần nào. `score` là điểm đại diện: cao nhất trong các lần đã kết thúc.
 */
export type StudentResultRow = {
    studentId: number;
    username: string | null;
    fullName: string | null;
    /** `null`: được giao qua lớp mà chưa vào kỳ thi. */
    joinedAt: string | null;
    attemptId: number | null;
    attemptStatus: AttemptStatus | null;
    startedAt: string | null;
    submittedAt: string | null;
    /** Số lần đã bắt đầu, kể cả lần đang làm. */
    attemptCount: number;
    correctCount: number | null;
    score: number | null;
};

/** Một lần làm bài trong danh sách các lần (ADR-0026). Điểm rỗng khi lần đó đang làm. */
export type AttemptListItem = {
    attemptId: number;
    studentId: number;
    attemptNumber: number;
    latest: boolean;
    status: AttemptStatus;
    startedAt: string;
    submittedAt: string | null;
    correctCount: number | null;
    score: number | null;
};

export type SessionResults = {
    sessionId: number;
    title: string;
    status: SessionStatus;
    maxScore: number;
    /** 0 nếu kỳ thi chưa mở. */
    totalQuestions: number;
    /** Tính trên cả kỳ thi, không chỉ trang hiện tại. */
    summary: ResultSummary;
    students: PageResponse<StudentResultRow>;
};

/** Một câu trong bài làm, kèm đáp án đúng. Câu trả lời ngắn dùng `textAnswer` và `acceptedAnswers` (ADR-0025). */
export type AttemptItem = {
    questionId: number;
    position: number;
    type: QuestionType;
    content: string;
    imageUrl: string | null;
    options: string[];
    /** Lựa chọn của câu trắc nghiệm; rỗng nếu học sinh bỏ trống. */
    selectedOption: number | null;
    /** Đáp án gõ của câu trả lời ngắn; rỗng nếu học sinh bỏ trống. */
    textAnswer: string | null;
    /** Chỉ có với câu trắc nghiệm một đáp án. */
    correctOption: number | null;
    /** Các lựa chọn của câu nhiều đáp án (ADR-0033); rỗng nếu học sinh bỏ trống. */
    selectedOptions: number[] | null;
    /** Chỉ có với câu nhiều đáp án. */
    correctOptions: number[] | null;
    /** Đúng sai học sinh chọn cho 4 ý, `null` là ý bỏ trống; cả câu `null` nếu bỏ trống (ADR-0034). */
    trueFalse: (boolean | null)[] | null;
    /** Chỉ có với câu đúng sai. */
    correctFlags: boolean[] | null;
    /** `null` với câu trắc nghiệm. */
    acceptedAnswers: string[] | null;
    /** Lời giải / giải thích đáp án; `null` nếu chưa có. */
    explanation: string | null;
    /** Câu đã hủy luôn `true`; câu đúng sai chỉ `true` khi đúng cả 4 ý. */
    correct: boolean;
    /** Điểm đạt và điểm tối đa của câu theo thang của kỳ thi (ADR-0034). */
    earnedPoints: number;
    maxPoints: number;
    /** Câu đã hủy, tính đúng cho mọi bài (ADR-0027). */
    voided: boolean;
    /** Tên chuyên đề và mức độ lúc mở kỳ thi (ADR-0035); `null` nếu câu chưa phân loại. */
    topicName: string | null;
    difficulty: Difficulty | null;
    /** Hình của từng lựa chọn (ADR-0036), theo thứ tự gốc như `options`; `null` nếu không có hình nào. */
    optionImageUrls: (string | null)[] | null;
};

export type TeacherAttempt = {
    attemptId: number;
    sessionId: number;
    studentId: number;
    username: string | null;
    fullName: string | null;
    attemptNumber: number;
    status: AttemptStatus;
    startedAt: string;
    deadline: string;
    submittedAt: string | null;
    maxScore: number;
    correctCount: number | null;
    score: number | null;
    answeredCount: number;
    totalQuestions: number;
    questions: AttemptItem[];
};

/** Một câu trong bản chụp đề của kỳ thi, cho giáo viên: luôn kèm đáp án (ADR-0027). */
export type SessionQuestion = {
    id: number;
    position: number;
    /** ID câu gốc trong ngân hàng, để sửa luôn câu gốc. */
    sourceQuestionId: number;
    type: QuestionType;
    content: string;
    imageUrl: string | null;
    /** Hình của từng lựa chọn (ADR-0036), cùng thứ tự với `options`; `null` nếu không có hình nào. */
    optionImageUrls: (string | null)[] | null;
    options: string[];
    correctOption: number | null;
    correctOptions: number[] | null;
    correctFlags: boolean[] | null;
    acceptedAnswers: string[] | null;
    /** Trọng số điểm của câu, chép từ đề lúc mở kỳ thi (ADR-0034). */
    weight: number;
    /** Lời giải / giải thích đáp án; `null` nếu chưa có. */
    explanation: string | null;
    /** Câu đã hủy, tính đúng cho mọi bài. */
    voided: boolean;
    /** Câu đang khác bản chụp đề: đã hủy, hoặc đáp án khác đáp án gốc. Hủy rồi bỏ hủy thì lại là `false`. */
    adjusted: boolean;
    /** Lần cuối sửa đáp án, hủy hoặc bỏ hủy; `null` nếu chưa đụng tới. */
    adjustedAt: string | null;
};

/**
 * Đáp án mới: lựa chọn đúng của câu trắc nghiệm, các lựa chọn đúng của câu nhiều đáp án, đúng sai của 4 ý câu đúng
 * sai, hoặc các đáp án chấp nhận được của câu trả lời ngắn.
 */
export type AnswerKeyInput =
    | { correctOption: number }
    | { correctOptions: number[] }
    | { correctFlags: boolean[] }
    | { acceptedAnswers: string[] };

/** Kết quả sửa đáp án hoặc hủy câu: câu sau khi đổi và số bài đã kết thúc được chấm lại. */
export type Adjustment = { question: SessionQuestion; regradedCount: number };

export const PAGE_SIZE = 20;

/**
 * Giờ bắt đầu muộn nhất trước. `status` rỗng thì lấy tất cả. `keyword` tìm theo tên hoặc mã tham gia; chuỗi rỗng
 * thì không lọc. Có `classroomId` thì chỉ lấy kỳ thi giao cho lớp đó, kèm `classProgress`.
 */
export function listSessions(
    page: number,
    status: SessionStatus | null,
    keyword = '',
    classroomId?: number,
): Promise<PageResponse<Session>> {
    const params = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
    if (status !== null) {
        params.set('status', status);
    }
    if (keyword !== '') {
        params.set('keyword', keyword);
    }
    if (classroomId !== undefined) {
        params.set('classroomId', String(classroomId));
    }
    return http.get(`/api/exam/sessions?${params}`);
}

/** Vài kỳ thi đầu của một trạng thái, cho trang Tổng quan. `sort` theo kiểu Spring, ví dụ `startAt,asc`. */
export async function listTopSessions(status: SessionStatus, sort: string, size: number): Promise<Session[]> {
    const params = new URLSearchParams({ status, sort, size: String(size) });
    return (await http.get<PageResponse<Session>>(`/api/exam/sessions?${params}`)).content;
}

export function getSession(id: number): Promise<Session> {
    return http.get(`/api/exam/sessions/${id}`);
}

/** Đề không dùng được (đã xóa, chưa có câu) báo `EXAM_NOT_AVAILABLE`. */
export function createSession(input: SessionInput): Promise<Session> {
    return http.post('/api/exam/sessions', input);
}

/** Thay danh sách lớp được giao, khi kỳ thi `CLASS` chưa đóng; người đã vào vẫn giữ chỗ. */
export function changeClassrooms(id: number, classroomIds: number[]): Promise<Session> {
    return http.put(`/api/exam/sessions/${id}/classrooms`, { classroomIds });
}

/** Mở sớm và chụp đề; sau đó sửa đề không ảnh hưởng kỳ thi. */
export function openSession(id: number): Promise<Session> {
    return http.post(`/api/exam/sessions/${id}/open`);
}

/** Kết thúc sớm; bài đang làm được chốt và chấm từ đáp án đã lưu. */
export function closeSession(id: number): Promise<Session> {
    return http.post(`/api/exam/sessions/${id}/close`);
}

export function cancelSession(id: number): Promise<Session> {
    return http.post(`/api/exam/sessions/${id}/cancel`);
}

export function setJoinOpen(id: number, open: boolean): Promise<Session> {
    return http.post(`/api/exam/sessions/${id}/${open ? 'unlock-join' : 'lock-join'}`);
}

/** Bật hoặc tắt giám sát, kể cả khi học sinh đang làm bài. */
export function changeProctored(id: number, proctored: boolean): Promise<Session> {
    return http.put(`/api/exam/sessions/${id}/proctored`, { proctored });
}

/** Đổi số lần mỗi học sinh được làm bài (1–100, 0 là không giới hạn), ở mọi trạng thái của kỳ thi. */
export function changeMaxAttempts(id: number, maxAttempts: number): Promise<Session> {
    return http.put(`/api/exam/sessions/${id}/max-attempts`, { maxAttempts });
}

/** Bật hoặc tắt đảo câu hỏi và đảo đáp án câu trắc nghiệm; áp dụng cho các lượt làm bài bắt đầu sau đó. */
export function changeShuffle(id: number, shuffleQuestions: boolean, shuffleOptions: boolean): Promise<Session> {
    return http.put(`/api/exam/sessions/${id}/shuffle`, { shuffleQuestions, shuffleOptions });
}

export function changeResultVisibility(id: number, resultVisibility: ResultVisibility): Promise<Session> {
    return http.put(`/api/exam/sessions/${id}/result-visibility`, { resultVisibility });
}

/** Điểm cao trước, chưa có điểm xuống sau, chưa vào thi ở cuối. Lọc theo lớp thì tóm tắt cũng chỉ tính lớp đó. */
export function getResults(
    id: number,
    page: number,
    status: ResultFilter | null,
    classroomId: number | null,
): Promise<SessionResults> {
    const params = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
    if (status !== null) {
        params.set('status', status);
    }
    if (classroomId !== null) {
        params.set('classroomId', String(classroomId));
    }
    return http.get(`/api/exam/sessions/${id}/results?${params}`);
}

/** Các lần làm của một học sinh trong kỳ thi, lần đầu trước. */
export function listStudentAttempts(sessionId: number, studentId: number): Promise<AttemptListItem[]> {
    return http.get(`/api/exam/sessions/${sessionId}/attempts?studentId=${studentId}`);
}

export function getAttempt(sessionId: number, attemptId: number): Promise<TeacherAttempt> {
    return http.get(`/api/exam/sessions/${sessionId}/attempts/${attemptId}`);
}

/** Cỡ trang lớn nhất backend cho (`max-page-size`). */
const MAX_PAGE_SIZE = 100;

/** Mọi học sinh của kỳ thi kèm tên kỳ thi, cho thanh chuyển học sinh ở trang xem bài làm. */
export type Roster = { title: string; status: SessionStatus; maxScore: number; rows: StudentResultRow[] };

/** Một lớp thường vừa một trang; lớp đông thì tải lần lượt các trang còn lại. */
export async function getRoster(id: number): Promise<Roster> {
    const rows: StudentResultRow[] = [];
    for (let page = 0; ; page++) {
        const params = new URLSearchParams({ page: String(page), size: String(MAX_PAGE_SIZE) });
        const result = await http.get<SessionResults>(`/api/exam/sessions/${id}/results?${params}`);
        rows.push(...result.students.content);
        if (page + 1 >= result.students.totalPages) {
            return { title: result.title, status: result.status, maxScore: result.maxScore, rows };
        }
    }
}

/** Các câu của kỳ thi theo thứ tự; rỗng nếu kỳ thi chưa mở. */
export function listSessionQuestions(sessionId: number): Promise<SessionQuestion[]> {
    return http.get(`/api/exam/sessions/${sessionId}/questions`);
}

/**
 * Sửa đáp án đúng trong kỳ thi rồi chấm lại mọi bài đã kết thúc (ADR-0027). Bài đang làm tự chấm theo đáp án mới
 * lúc nộp. Kỳ thi chưa mở hoặc đã hủy báo `INVALID_SESSION_STATE`.
 */
export function changeAnswerKey(sessionId: number, questionId: number, key: AnswerKeyInput): Promise<Adjustment> {
    return http.put(`/api/exam/sessions/${sessionId}/questions/${questionId}/answer-key`, key);
}

/** Hủy câu (tính đúng cho mọi bài) hoặc bỏ hủy, rồi chấm lại mọi bài đã kết thúc. */
export function changeVoided(sessionId: number, questionId: number, voided: boolean): Promise<Adjustment> {
    return http.put(`/api/exam/sessions/${sessionId}/questions/${questionId}/voided`, { voided });
}

/** Bổ sung, sửa hoặc xóa lời giải của câu trong kỳ thi (không chấm lại điểm). */
export function changeExplanation(
    sessionId: number,
    questionId: number,
    explanation: string | null,
): Promise<SessionQuestion> {
    return http.put(`/api/exam/sessions/${sessionId}/questions/${questionId}/explanation`, { explanation });
}
