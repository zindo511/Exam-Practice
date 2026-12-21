import { expect, test } from 'vitest';
import type { MySession } from './api';
import { backToHistory, canRetake, listPath, nextStep, pageFromParam } from './nextStep';

function session(overrides: Partial<MySession>): MySession {
    return {
        id: 7,
        title: 'Kiểm tra 15 phút',
        status: 'SCHEDULED',
        startAt: '2026-11-26T08:00:00Z',
        endAt: '2026-11-26T09:00:00Z',
        durationMinutes: null,
        resultVisibility: 'SCORE',
        proctored: true,
        maxScore: 10,
        maxAttempts: 1,
        attemptCount: 0,
        attemptId: null,
        attemptStatus: null,
        submittedAt: null,
        correctCount: null,
        score: null,
        joined: true,
        ...overrides,
    };
}

test('chưa mở thì vào phòng chờ, nút viền', () => {
    expect(nextStep(session({}))).toMatchObject({ label: 'Vào phòng chờ', to: '/student/sessions/7', primary: false });
});

test('đang mở mà chưa làm thì vẫn là vào phòng chờ để đọc luật thi, nút nổi bật', () => {
    expect(nextStep(session({ status: 'OPEN' })))
        .toMatchObject({ label: 'Vào phòng chờ', to: '/student/sessions/7', primary: true, note: 'Kỳ thi đang mở.' });
});

test('đang làm thì tiếp tục bài làm', () => {
    expect(nextStep(session({ status: 'OPEN', attemptId: 3, attemptStatus: 'IN_PROGRESS' })))
        .toMatchObject({ label: 'Tiếp tục làm bài', to: '/student/attempts/3' });
});

test('bài đã kết thúc thì xem bài, kể cả khi kỳ thi đã đóng', () => {
    expect(nextStep(session({ status: 'CLOSED', attemptId: 3, attemptStatus: 'EXPIRED' })))
        .toMatchObject({ label: 'Xem bài làm', to: '/student/attempts/3' });
});

test('kỳ thi đã đóng hoặc bị hủy mà chưa làm thì không có nút', () => {
    expect(nextStep(session({ status: 'CLOSED' })).to).toBeNull();
    expect(nextStep(session({ status: 'CANCELLED' })).to).toBeNull();
});

test('chưa mở, đang mở hay đang làm dở thì về tab Sắp tới', () => {
    expect(listPath(session({}))).toBe('/student');
    expect(listPath(session({ status: 'OPEN' }))).toBe('/student');
    expect(listPath(session({ status: 'OPEN', attemptStatus: 'IN_PROGRESS' }))).toBe('/student');
});

test('làm xong bài, kỳ thi đã đóng hay bị hủy thì về tab Lịch sử điểm', () => {
    expect(listPath(session({ status: 'OPEN', attemptStatus: 'SUBMITTED' }))).toBe('/student?tab=history');
    expect(listPath(session({ status: 'CLOSED' }))).toBe('/student?tab=history');
    expect(listPath(session({ status: 'CANCELLED' }))).toBe('/student?tab=history');
});

test('số trang trên URL đếm từ 1; sai hoặc thiếu thì về trang đầu', () => {
    expect(pageFromParam('3')).toBe(2);
    expect(pageFromParam('1')).toBe(0);
    expect(pageFromParam(null)).toBe(0);
    expect(pageFromParam('0')).toBe(0);
    expect(pageFromParam('abc')).toBe(0);
    expect(pageFromParam('1.5')).toBe(0);
});

test('quay lại từ bài làm về đúng trang lịch sử đã rời', () => {
    expect(backToHistory({ back: '/student?tab=history&page=3' })).toBe('/student?tab=history&page=3');
    expect(backToHistory({ back: '/student/classrooms/4?tab=history' })).toBe('/student/classrooms/4?tab=history');
});

test('không đi từ bảng lịch sử thì về trang đầu của tab lịch sử', () => {
    expect(backToHistory(null)).toBe('/student?tab=history');
    expect(backToHistory({ back: 'https://evil.example' })).toBe('/student?tab=history');
    expect(backToHistory({ back: 3 })).toBe('/student?tab=history');
});

const DURING = new Date('2026-11-26T08:30:00Z');

test('kỳ thi cho làm nhiều lần, còn lượt và còn giờ thì làm lại qua phòng chờ', () => {
    const finished = session({ status: 'OPEN', maxAttempts: 3, attemptCount: 1, attemptId: 3, attemptStatus: 'SUBMITTED' });
    expect(nextStep(finished, DURING))
        .toMatchObject({ label: 'Làm lại (còn 2 lần)', to: '/student/sessions/7', primary: true });
    expect(nextStep({ ...finished, maxAttempts: 0 }, DURING)).toMatchObject({ label: 'Làm lại' });
});

test('hết lượt, đã quá giờ đóng hoặc còn bài đang làm thì không làm lại', () => {
    const finished = session({ status: 'OPEN', maxAttempts: 2, attemptCount: 1, attemptId: 3, attemptStatus: 'SUBMITTED' });
    expect(canRetake(finished, DURING)).toBe(true);
    expect(canRetake({ ...finished, attemptCount: 2 }, DURING)).toBe(false);
    expect(canRetake(finished, new Date('2026-11-26T09:00:00Z'))).toBe(false);
    expect(canRetake({ ...finished, status: 'CLOSED' }, DURING)).toBe(false);
    expect(canRetake({ ...finished, attemptStatus: 'IN_PROGRESS' }, DURING)).toBe(false);
    expect(nextStep({ ...finished, attemptCount: 2 }, DURING)).toMatchObject({ label: 'Xem bài làm' });
});
