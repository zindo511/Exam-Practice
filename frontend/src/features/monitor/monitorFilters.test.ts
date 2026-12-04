import { expect, test } from 'vitest';
import type { MonitorRow } from './api';
import { eventText, matches, newViolators } from './monitorFilters';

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
        ...overrides,
    };
}

test('đã kết thúc gồm tự nộp, hết giờ và bị khóa', () => {
    expect(matches('ENDED', row({ status: 'SUBMITTED' }))).toBe(true);
    expect(matches('ENDED', row({ status: 'EXPIRED' }))).toBe(true);
    expect(matches('ENDED', row({ status: 'LOCKED' }))).toBe(true);
    expect(matches('ENDED', row({ status: 'IN_PROGRESS' }))).toBe(false);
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
