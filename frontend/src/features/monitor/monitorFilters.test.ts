import { expect, test } from 'vitest';
import type { MonitorRow } from './api';
import { eventText, matches } from './monitorFilters';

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
