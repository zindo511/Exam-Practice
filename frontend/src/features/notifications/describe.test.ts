import { describe, expect, it } from 'vitest';
import type { AppNotification } from './api';
import { describeNotification, formatAgo } from './describe';

const base: AppNotification = {
    id: 1, type: 'EXAM_ASSIGNED', sessionId: 7, classroomId: null, title: 'Kiểm tra',
    startAt: '2026-12-23T01:00:00Z', endAt: '2026-12-23T02:00:00Z', createdAt: '2026-12-22T01:00:00Z', read: false,
};

describe('describeNotification', () => {
    it('kỳ thi được giao có giờ thi và dẫn về danh sách của học sinh', () => {
        const view = describeNotification(base);
        expect(view.detail).toContain('2026');
        expect(view.to).toBe('/student');
    });

    it('thông báo của giáo viên dẫn tới đúng kỳ thi và đúng lớp', () => {
        const noTime = { ...base, startAt: null, endAt: null };
        expect(describeNotification({ ...noTime, type: 'ATTEMPT_FINISHED' }))
            .toEqual({ heading: 'Có bài mới kết thúc', to: '/teacher/sessions/7' });
        expect(describeNotification({ ...noTime, type: 'CLASS_JOIN_REQUESTED', sessionId: null, classroomId: 12 }).to)
            .toBe('/teacher/classrooms/12');
    });
});

describe('formatAgo', () => {
    const now = new Date('2026-12-22T10:00:00Z');

    it.each([
        ['2026-12-22T09:59:30Z', 'Vừa xong'],
        ['2026-12-22T09:55:00Z', '5 phút trước'],
        ['2026-12-22T07:00:00Z', '3 giờ trước'],
    ])('%s', (iso, expected) => {
        expect(formatAgo(iso, now)).toBe(expected);
    });

    it('giờ máy chủ nhanh hơn máy người dùng thì vẫn là vừa xong', () => {
        expect(formatAgo('2026-12-22T10:00:20Z', now)).toBe('Vừa xong');
    });
});
