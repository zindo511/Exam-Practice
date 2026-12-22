import { formatTimeRange } from '../sessions/format';
import type { AppNotification } from './api';

export type NotificationView = {
    /** Chuyện gì xảy ra; tên kỳ thi hoặc lớp hiện riêng ở dòng dưới. */
    heading: string;
    /** Giờ thi, nếu cần. */
    detail?: string;
    /** Trang mở ra khi bấm. */
    to: string;
};

/** Câu chữ và nơi dẫn tới của một thông báo. */
export function describeNotification(notification: AppNotification): NotificationView {
    const { type, sessionId, classroomId, startAt, endAt } = notification;
    const time = startAt !== null && endAt !== null ? formatTimeRange(startAt, endAt).join(', ') : undefined;
    switch (type) {
        case 'EXAM_ASSIGNED':
            return { heading: 'Bạn được giao kỳ thi mới', detail: time, to: '/student' };
        case 'EXAM_CANCELLED':
            return { heading: 'Kỳ thi đã bị hủy', detail: time, to: '/student' };
        case 'RESULTS_PUBLISHED':
            return { heading: 'Đã có kết quả thi', to: '/student?tab=history' };
        case 'CLASS_APPROVED':
            return { heading: 'Bạn đã được duyệt vào lớp', to: `/student/classrooms/${classroomId}` };
        case 'ATTEMPT_FINISHED':
            return { heading: 'Có bài mới kết thúc', to: `/teacher/sessions/${sessionId}` };
        case 'CLASS_JOIN_REQUESTED':
            return { heading: 'Có học sinh chờ duyệt vào lớp', to: `/teacher/classrooms/${classroomId}` };
    }
}

/** "Vừa xong", "5 phút trước", "3 giờ trước"; quá một ngày thì ghi ngày. */
export function formatAgo(iso: string, now: Date = new Date()): string {
    const date = new Date(iso);
    const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
    if (minutes < 1) {
        return 'Vừa xong';
    }
    if (minutes < 60) {
        return `${minutes} phút trước`;
    }
    return minutes < 24 * 60 ? `${Math.floor(minutes / 60)} giờ trước` : date.toLocaleDateString('vi-VN');
}
