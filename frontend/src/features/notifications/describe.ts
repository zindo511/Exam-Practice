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

/** 0 giờ của ngày `now` ở máy người dùng, cộng thêm `offset` ngày. */
function startOfDay(now: Date, offset = 0): Date {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
}

export type DayGroup = { label: string; items: AppNotification[] };

/** Chia danh sách (mới nhất trước) thành Hôm nay, Hôm qua, Trước đó theo ngày ở máy người dùng; bỏ nhóm rỗng. */
export function groupByDay(items: AppNotification[], now: Date = new Date()): DayGroup[] {
    const today = startOfDay(now);
    const yesterday = startOfDay(now, -1);
    const groups: DayGroup[] = [
        { label: 'Hôm nay', items: [] },
        { label: 'Hôm qua', items: [] },
        { label: 'Trước đó', items: [] },
    ];
    for (const item of items) {
        const createdAt = new Date(item.createdAt);
        groups[createdAt >= today ? 0 : createdAt >= yesterday ? 1 : 2]?.items.push(item);
    }
    return groups.filter((group) => group.items.length > 0);
}

/** Hôm nay: "Vừa xong", "5 phút trước", "3 giờ trước". Hôm qua: giờ, vì ngày đã có ở nhãn nhóm. Trước đó: ngày. */
export function formatAgo(iso: string, now: Date = new Date()): string {
    const date = new Date(iso);
    if (date < startOfDay(now, -1)) {
        return date.toLocaleDateString('vi-VN');
    }
    if (date < startOfDay(now)) {
        return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    }
    const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
    if (minutes < 1) {
        return 'Vừa xong';
    }
    if (minutes < 60) {
        return `${minutes} phút trước`;
    }
    return `${Math.floor(minutes / 60)} giờ trước`;
}
