import { expect, test } from 'vitest';
import type { MonitorRow } from './api';
import { eventText, filtersFor, formatOfflineDuration, inClass, matches, newViolators, stateLabel } from './monitorFilters';

function row(overrides: Partial<MonitorRow>): MonitorRow {
    return {
        studentId: 1,
        username: 'hs1',
        fullName: 'Học sinh 1',
        attemptId: null,
        status: 'NOT_STARTED',
        answeredCount: 0,
        startedAt: null,
        deadline: null,
        submittedAt: null,
        violationCount: 0,
        connectionStatus: null,
        lastSeenAt: null,
        currentQuestion: null,
        ...overrides,
    };
}

test('đã kết thúc gồm tự nộp, hết giờ và bị khóa', () => {
    expect(matches('ENDED', row({ status: 'SUBMITTED' }))).toBe(true);
    expect(matches('ENDED', row({ status: 'EXPIRED' }))).toBe(true);
    expect(matches('ENDED', row({ status: 'LOCKED' }))).toBe(true);
    expect(matches('ENDED', row({ status: 'IN_PROGRESS' }))).toBe(false);
});

test('chưa vào khác chưa bắt đầu, và gọi là vắng khi kỳ thi đã đóng', () => {
    expect(matches('NOT_JOINED', row({ status: 'NOT_JOINED' }))).toBe(true);
    expect(matches('NOT_STARTED', row({ status: 'NOT_JOINED' }))).toBe(false);
    expect(matches('ENDED', row({ status: 'NOT_JOINED' }))).toBe(false);
    expect(stateLabel('NOT_JOINED', false)).toBe('Chưa vào');
    expect(stateLabel('NOT_JOINED', true)).toBe('Vắng');
});

test('nút lọc theo cách vào thi và chế độ giám sát', () => {
    expect(filtersFor(false, false, false).map((f) => f.key))
        .toEqual(['ALL', 'IN_PROGRESS', 'VIOLATION', 'NOT_STARTED', 'ENDED']);
    expect(filtersFor(true, true, true).at(-1)).toEqual({ key: 'NOT_JOINED', label: 'Vắng' });
});

test('lọc theo lớp giữ thứ tự; không chọn lớp thì giữ nguyên', () => {
    const rows = [row({ studentId: 1 }), row({ studentId: 2 }), row({ studentId: 3 })];

    expect(inClass(rows, { id: 7, name: '10A1', studentIds: [3, 1] }).map((r) => r.studentId)).toEqual([1, 3]);
    expect(inClass(rows, undefined)).toBe(rows);
});

test('có vi phạm tính theo số lần, không theo trạng thái', () => {
    expect(matches('VIOLATION', row({ status: 'SUBMITTED', violationCount: 2 }))).toBe(true);
    expect(matches('VIOLATION', row({ status: 'IN_PROGRESS' }))).toBe(false);
});

test('nhật ký cộng giờ kèm ghi chú của backend', () => {
    expect(eventText('TEACHER_EXTENDED_TIME', 'Cộng 10 phút')).toBe('Giáo viên cộng 10 phút');
    expect(eventText('TEACHER_EXTENDED_TIME', null)).toBe('Giáo viên cộng giờ');
});

test('nhật ký mất focus', () => {
    expect(eventText('FOCUS_LOST', null)).toBe('Mở ứng dụng khác');
    expect(eventText('FOCUS_RETURNED', null)).toBe('Quay lại bài làm');
});

test('vi phạm mới là số vi phạm tăng so với lần tải trước', () => {
    const rows = [
        row({ studentId: 1, violationCount: 2 }),
        row({ studentId: 2, violationCount: 1 }),
        row({ studentId: 3, violationCount: 1 }),
    ];
    const previous = new Map([[1, 2], [2, 0]]);

    expect(newViolators(previous, rows)).toEqual([2, 3]);
});

test('lần tải đầu không có vi phạm mới', () => {
    expect(newViolators(null, [row({ studentId: 1, violationCount: 5 })])).toEqual([]);
});

test('lọc mất kết nối chỉ khớp dòng có connectionStatus là OFFLINE', () => {
    expect(matches('OFFLINE', row({ status: 'IN_PROGRESS', connectionStatus: 'OFFLINE' }))).toBe(true);
    expect(matches('OFFLINE', row({ status: 'IN_PROGRESS', connectionStatus: 'ONLINE' }))).toBe(false);
    expect(matches('OFFLINE', row({ status: 'IN_PROGRESS', connectionStatus: null }))).toBe(false);
});

test('tính thời gian mất tín hiệu theo giờ server', () => {
    const serverTime = '2026-12-09T08:05:00Z';
    const receivedAt = 1_000_000;

    expect(formatOfflineDuration(null, serverTime, receivedAt, receivedAt)).toBeNull();
    expect(formatOfflineDuration('2026-12-09T08:04:12Z', serverTime, receivedAt, receivedAt)).toBe('48 giây');
    expect(formatOfflineDuration('2026-12-09T08:02:00Z', serverTime, receivedAt, receivedAt + 5_000)).toBe('3 phút');
    expect(formatOfflineDuration('2026-12-09T07:05:00Z', serverTime, receivedAt, receivedAt)).toBe('1 giờ');
    expect(formatOfflineDuration('2026-12-09T06:40:00Z', serverTime, receivedAt, receivedAt)).toBe('1 giờ 25 phút');
});
