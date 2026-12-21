import { notJoinedLabel } from '../sessions/format';
import type { EventType, MonitorClass, MonitorRow, MonitorState } from './api';

export type Filter = 'ALL' | 'NOT_JOINED' | 'IN_PROGRESS' | 'OFFLINE' | 'VIOLATION' | 'NOT_STARTED' | 'ENDED';

const FILTER_LABEL: Record<Exclude<Filter, 'NOT_JOINED'>, string> = {
    ALL: 'Tất cả',
    IN_PROGRESS: 'Đang làm',
    OFFLINE: 'Mất kết nối',
    VIOLATION: 'Có vi phạm',
    NOT_STARTED: 'Chưa bắt đầu',
    ENDED: 'Đã kết thúc',
};

/** Các nút lọc theo thứ tự: chỉ có "Mất kết nối" khi bật giám sát, chỉ có "Chưa vào" khi kỳ thi giao cho lớp. */
export function filtersFor(proctored: boolean, byClass: boolean, closed: boolean): { key: Filter; label: string }[] {
    const keys = (Object.keys(FILTER_LABEL) as (keyof typeof FILTER_LABEL)[])
        .filter((key) => proctored || key !== 'OFFLINE');
    return [
        ...keys.map((key) => ({ key, label: FILTER_LABEL[key] })),
        ...(byClass ? [{ key: 'NOT_JOINED' as const, label: notJoinedLabel(closed) }] : []),
    ];
}

/** Học sinh của lớp đang lọc; không lọc thì trả nguyên danh sách. */
export function inClass(rows: MonitorRow[], classroom: MonitorClass | undefined): MonitorRow[] {
    if (classroom === undefined) {
        return rows;
    }
    const ids = new Set(classroom.studentIds);
    return rows.filter((row) => ids.has(row.studentId));
}

const TESTS: Record<Filter, (row: MonitorRow) => boolean> = {
    ALL: () => true,
    NOT_JOINED: (row) => row.status === 'NOT_JOINED',
    IN_PROGRESS: (row) => row.status === 'IN_PROGRESS',
    OFFLINE: (row) => row.connectionStatus === 'OFFLINE',
    VIOLATION: (row) => row.violationCount > 0,
    NOT_STARTED: (row) => row.status === 'NOT_STARTED',
    ENDED: (row) => row.status === 'SUBMITTED' || row.status === 'EXPIRED' || row.status === 'LOCKED',
};

export function matches(filter: Filter, row: MonitorRow): boolean {
    return TESTS[filter](row);
}

const STATE_LABEL: Record<Exclude<MonitorState, 'NOT_JOINED'>, string> = {
    NOT_STARTED: 'Chưa bắt đầu',
    IN_PROGRESS: 'Đang làm',
    SUBMITTED: 'Đã nộp',
    EXPIRED: 'Hết giờ',
    LOCKED: 'Bị khóa',
};

/** Chưa vào thì gọi là vắng khi kỳ thi đã đóng. */
export function stateLabel(state: MonitorState, closed: boolean): string {
    return state === 'NOT_JOINED' ? notJoinedLabel(closed) : STATE_LABEL[state];
}

/** Câu nhật ký; sự kiện của giáo viên kèm ghi chú backend lưu, ví dụ "Cộng 10 phút". */
export function eventText(type: EventType, detail: string | null): string {
    switch (type) {
        case 'TAB_HIDDEN':
            return 'Rời tab';
        case 'TAB_VISIBLE':
            return 'Quay lại tab';
        case 'FULLSCREEN_EXIT':
            return 'Thoát toàn màn hình';
        case 'FOCUS_LOST':
            return 'Mở ứng dụng khác';
        case 'FOCUS_RETURNED':
            return 'Quay lại bài làm';
        case 'TEACHER_EXTENDED_TIME':
            // Backend ghi "Cộng 10 phút"; ghép thành "Giáo viên cộng 10 phút" như bản thiết kế.
            return detail === null ? 'Giáo viên cộng giờ' : `Giáo viên ${detail.charAt(0).toLowerCase()}${detail.slice(1)}`;
        case 'TEACHER_LOCKED':
            return 'Giáo viên khóa bài';
    }
}

/**
 * Học sinh có số vi phạm tăng so với lần tải trước, để màn giám sát làm nổi họ. Lần tải đầu (`previous` rỗng)
 * không tính: vi phạm có từ trước khi giáo viên mở màn không phải "mới".
 */
export function newViolators(previous: Map<number, number> | null, rows: MonitorRow[]): number[] {
    if (previous === null) {
        return [];
    }
    return rows
        .filter((row) => row.violationCount > (previous.get(row.studentId) ?? 0))
        .map((row) => row.studentId);
}

/**
 * Thời gian đã trôi qua từ tín hiệu heartbeat cuối cùng, tính theo giờ server để không lệch giờ máy giáo viên.
 * Trả chuỗi rỗng nếu chưa từng nhận được nhịp nào.
 */
export function formatOfflineDuration(
    lastSeenAt: string | null,
    serverTime: string,
    receivedAt: number,
    now: number,
): string | null {
    if (lastSeenAt === null) {
        return null;
    }
    const serverNow = now + (Date.parse(serverTime) - receivedAt);
    const seconds = Math.max(0, Math.floor((serverNow - Date.parse(lastSeenAt)) / 1000));
    if (seconds < 60) {
        return `${seconds} giây`;
    }
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) {
        return `${minutes} phút`;
    }
    const hours = Math.floor(minutes / 60);
    const remMinutes = minutes % 60;
    return remMinutes > 0 ? `${hours} giờ ${remMinutes} phút` : `${hours} giờ`;
}
