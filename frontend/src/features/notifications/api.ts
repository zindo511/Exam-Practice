import { http } from '../../shared/http';
import type { PageResponse } from '../../shared/page';

export type NotificationType =
    | 'EXAM_ASSIGNED'
    | 'EXAM_CANCELLED'
    | 'RESULTS_PUBLISHED'
    | 'CLASS_APPROVED'
    | 'ATTEMPT_FINISHED'
    | 'CLASS_JOIN_REQUESTED';

/** Thông báo của người đang đăng nhập (ADR-0038). */
export type AppNotification = {
    id: number;
    type: NotificationType;
    /** Có một trong hai: kỳ thi hoặc lớp được nói tới. */
    sessionId: number | null;
    classroomId: number | null;
    /** Tên kỳ thi hoặc tên lớp lúc tạo thông báo. */
    title: string;
    /** Giờ thi, chỉ có ở thông báo giao và hủy kỳ thi. */
    startAt: string | null;
    endAt: string | null;
    createdAt: string;
    read: boolean;
};

const PAGE_SIZE = 10;

/** Key chung của danh sách và số chưa đọc, để làm mới cả hai cùng lúc. */
export const NOTIFICATIONS_KEY = ['notifications'];

export function listNotifications(page: number): Promise<PageResponse<AppNotification>> {
    return http.get(`/api/notifications?page=${page}&size=${PAGE_SIZE}`);
}

export function getUnreadCount(): Promise<{ count: number }> {
    return http.get('/api/notifications/unread-count');
}

export function markNotificationRead(id: number): Promise<void> {
    return http.post(`/api/notifications/${id}/read`);
}

export function markAllNotificationsRead(): Promise<void> {
    return http.post('/api/notifications/read-all');
}

export type NotificationPreferences = { emailEnabled: boolean };

export function getPreferences(): Promise<NotificationPreferences> {
    return http.get('/api/notifications/preferences');
}

export function updatePreferences(preferences: NotificationPreferences): Promise<NotificationPreferences> {
    return http.put('/api/notifications/preferences', preferences);
}
