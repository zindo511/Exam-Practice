import { http } from '../../shared/http';
import type { PageResponse } from '../../shared/page';
import type { SessionStatus } from '../sessions/api';

/**
 * Trạng thái bài làm nhìn từ màn giám sát; `NOT_JOINED` là được giao qua lớp mà chưa vào (ADR-0037), `NOT_STARTED`
 * là đã vào phòng chờ mà chưa làm.
 */
export type MonitorState = 'NOT_JOINED' | 'NOT_STARTED' | 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED' | 'LOCKED';

/** Trạng thái kết nối tính từ heartbeat (ADR-0031). */
export type ConnectionStatus = 'ONLINE' | 'OFFLINE';

/** Một học sinh đã tham gia hoặc được giao mà chưa vào; các field bài làm rỗng nếu chưa bắt đầu. */
export type MonitorRow = {
    studentId: number;
    username: string | null;
    fullName: string | null;
    attemptId: number | null;
    status: MonitorState;
    answeredCount: number;
    startedAt: string | null;
    deadline: string | null;
    submittedAt: string | null;
    /** Số lần rời tab và thoát toàn màn hình. */
    violationCount: number;
    /** `null` khi tắt giám sát hoặc bài không còn `IN_PROGRESS`. */
    connectionStatus: ConnectionStatus | null;
    /** Thời điểm nhận heartbeat gần nhất; `null` nếu chưa có tín hiệu hoặc `connectionStatus` rỗng. */
    lastSeenAt: string | null;
    /** Thứ tự câu học sinh đang xem (từ 1); `null` nếu chưa có hoặc `connectionStatus` rỗng. */
    currentQuestion: number | null;
};

/** Cả lớp cùng lúc, không phân trang; `serverTime` để tính thời gian còn lại theo giờ server. */
export type Monitor = {
    sessionId: number;
    title: string;
    status: SessionStatus;
    startAt: string;
    endAt: string;
    /** Kỳ thi đang bật giám sát không. Vi phạm ghi trước khi tắt vẫn có trong `violationCount`. */
    proctored: boolean;
    /** 0 khi kỳ thi chưa mở. */
    totalQuestions: number;
    serverTime: string;
    students: MonitorRow[];
    /** Các lớp được giao, để lọc tại chỗ; rỗng nếu kỳ thi vào bằng mã. */
    classrooms: MonitorClass[];
};

export type MonitorClass = { id: number; name: string; studentIds: number[] };

export type ReceivedMonitor = Monitor & { receivedAt: number };

export type EventType =
    | 'TAB_HIDDEN'
    | 'TAB_VISIBLE'
    | 'FULLSCREEN_EXIT'
    | 'FOCUS_LOST'
    | 'FOCUS_RETURNED'
    | 'TEACHER_EXTENDED_TIME'
    | 'TEACHER_LOCKED';

/** Một dòng nhật ký; hiển thị `receivedAt` (giờ server), vì `occurredAt` là giờ máy học sinh. */
export type AttemptEvent = {
    id: number;
    type: EventType;
    detail: string | null;
    occurredAt: string;
    receivedAt: string;
    violation: boolean;
};

export async function getMonitor(sessionId: number): Promise<ReceivedMonitor> {
    const monitor = await http.get<Monitor>(`/api/proctor/sessions/${sessionId}`);
    return { ...monitor, receivedAt: Date.now() };
}

/** Mới nhất trước. */
export function getEvents(sessionId: number, attemptId: number): Promise<PageResponse<AttemptEvent>> {
    return http.get(`/api/proctor/sessions/${sessionId}/attempts/${attemptId}/events?page=0&size=50`);
}

/** Không giới hạn số phút; bài được phép kết thúc sau giờ đóng kỳ thi (ADR-0018). */
export function extendTime(attemptId: number, minutes: number): Promise<void> {
    return http.post(`/api/proctor/attempts/${attemptId}/extend-time`, { minutes });
}

/** Bài kết thúc ngay và được chấm từ đáp án đã lưu. */
export function lockAttempt(attemptId: number): Promise<void> {
    return http.post(`/api/proctor/attempts/${attemptId}/lock`);
}
