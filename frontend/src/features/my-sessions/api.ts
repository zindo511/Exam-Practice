import { http } from '../../shared/http';
import type { PageResponse } from '../../shared/page';
import type { AttemptStatus, ResultVisibility, SessionStatus } from '../sessions/api';

/**
 * Kỳ thi học sinh đã tham gia hoặc được giao qua lớp. Không có mã tham gia và ID đề, vì đó là thông tin của giáo viên.
 * `durationMinutes` rỗng tới khi mở; `correctCount` và `score` chỉ có khi bài đã kết thúc và kỳ thi không ẩn điểm.
 */
export type MySession = {
    id: number;
    title: string;
    status: SessionStatus;
    startAt: string;
    endAt: string;
    durationMinutes: number | null;
    resultVisibility: ResultVisibility;
    /** Có giám sát thì bấm "Bắt đầu" sẽ vào toàn màn hình. */
    proctored: boolean;
    maxScore: number;
    /** Số lần được làm; 0 là không giới hạn (ADR-0026). */
    maxAttempts: number;
    /** Số lần đã bắt đầu, kể cả lần đang làm. */
    attemptCount: number;
    /** Lần làm mới nhất; trạng thái theo lần này, còn `correctCount` và `score` là của lần điểm cao nhất. */
    attemptId: number | null;
    attemptStatus: AttemptStatus | null;
    /** Lúc bài kết thúc (nộp, hết giờ hoặc bị khóa); rỗng khi chưa kết thúc. */
    submittedAt: string | null;
    correctCount: number | null;
    score: number | null;
    /** `false` là được giao qua lớp mà chưa vào (ADR-0037); kỳ thi đã đóng thì là vắng thi. */
    joined: boolean;
};

/** Một lần làm trong kỳ thi; `correctCount` và `score` rỗng khi chưa kết thúc hoặc kỳ thi ẩn điểm. */
export type MyAttempt = {
    attemptId: number;
    attemptNumber: number;
    latest: boolean;
    status: AttemptStatus;
    startedAt: string;
    submittedAt: string | null;
    correctCount: number | null;
    score: number | null;
};

/** Phần bài làm màn này cần; đủ trường có ở màn làm bài. */
export type StartedAttempt = { id: number; sessionId: number };

export const PAGE_SIZE = 20;

/**
 * Nhập mã để vào phòng chờ; nhập lại mã của kỳ thi đã tham gia vẫn trả về kỳ thi đó. Mã sai, kỳ thi đã
 * khóa hoặc đã kết thúc báo `INVALID_ACCESS_CODE`; kỳ thi giao cho lớp mà mình không thuộc báo `NOT_CLASS_MEMBER`; sai quá 5 lần trong 15 phút báo `ACCESS_CODE_ATTEMPTS_EXCEEDED`.
 */
export function joinSession(accessCode: string): Promise<MySession> {
    return http.post('/api/exam/sessions/join', { accessCode });
}

/** Vào phòng chờ của kỳ thi được giao qua lớp, không cần mã. Đã khóa tham gia báo `SESSION_JOIN_CLOSED`. */
export function joinAssignedSession(id: number): Promise<MySession> {
    return http.post(`/api/exam/my-sessions/${id}/join`);
}

/**
 * Hai tab của "Kỳ thi của tôi"; mỗi kỳ thi nằm đúng một tab. `UPCOMING`: chưa mở hoặc đang mở mà chưa làm
 * xong bài. `PAST`: đã làm xong bài, hoặc kỳ thi đã đóng hay bị hủy.
 */
export type MySessionScope = 'UPCOMING' | 'PAST';

/** Key của một trang danh sách; làm mới mọi danh sách bằng tiền tố `['my-sessions']`. */
export function mySessionsKey(scope: MySessionScope, page: number, classroomId?: number): unknown[] {
    return ['my-sessions', scope, page, classroomId ?? null];
}

/** `UPCOMING` giờ bắt đầu sớm nhất trước; `PAST` muộn nhất trước. Có `classroomId` thì chỉ kỳ thi giao cho lớp đó. */
export function listMySessions(
    scope: MySessionScope,
    page: number,
    classroomId?: number,
): Promise<PageResponse<MySession>> {
    const filter = classroomId === undefined ? '' : `&classroomId=${classroomId}`;
    return http.get(`/api/exam/my-sessions?scope=${scope}&page=${page}&size=${PAGE_SIZE}${filter}`);
}

export function getMySession(id: number): Promise<MySession> {
    return http.get(`/api/exam/my-sessions/${id}`);
}

/** Các lần làm của mình trong kỳ thi, lần đầu trước. */
export function listMyAttempts(sessionId: number): Promise<MyAttempt[]> {
    return http.get(`/api/exam/my-sessions/${sessionId}/attempts`);
}

/**
 * Bắt đầu một lần làm; đồng hồ chạy ngay. Kỳ thi chưa mở báo `SESSION_NOT_OPEN`; còn lần đang làm báo
 * `ATTEMPT_ALREADY_STARTED`; hết lượt báo `ATTEMPT_LIMIT_REACHED`.
 */
export function startAttempt(sessionId: number): Promise<StartedAttempt> {
    return http.post(`/api/exam/sessions/${sessionId}/attempts`);
}
