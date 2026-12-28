// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from 'antd';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Session, SessionStatus } from './api';
import { SessionCards } from './SessionCards';

function session(id: number, status: SessionStatus, participantCount = 5): Session {
    return {
        id, examId: 1, title: `Kỳ thi ${id}`, accessCode: `MA${id}`, joinOpen: true, status, resultVisibility: 'SCORE',
        proctored: true, shuffleQuestions: false, shuffleOptions: false, maxScore: 10, maxAttempts: 1,
        startAt: '2026-12-01T01:00:00Z', endAt: '2026-12-01T02:00:00Z', durationMinutes: 45, openedAt: null,
        closedAt: null, createdAt: '2026-12-01T00:00:00Z', examUsable: null, participantCount, finishedCount: 3,
        accessMode: 'CODE', classrooms: [], classProgress: null,
    };
}

beforeEach(() => {
    // jsdom không có matchMedia, mà Ant Design cần.
    vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

test('mã chỉ hiện khi còn dùng được; mỗi trạng thái có nút của việc hay làm nhất', () => {
    const content = [session(1, 'OPEN'), session(2, 'SCHEDULED'), session(3, 'CLOSED'), session(4, 'CANCELLED'), session(5, 'CLOSED', 0)];
    render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <App><MemoryRouter>
                <SessionCards
                    data={{ content, page: 0, size: 20, totalElements: 5, totalPages: 1 }}
                    loading={false}
                    onPageChange={() => {}}
                />
            </MemoryRouter></App>
        </QueryClientProvider>,
    );
    const cards = screen.getAllByRole('listitem').map((card) => within(card));
    expect(cards.map((card, i) => card.queryByText(`MA${i + 1}`) !== null)).toEqual([true, true, false, false, false]);
    expect(cards[0]!.getByRole('link', { name: 'Giám sát Kỳ thi 1' }).getAttribute('href')).toBe('/teacher/sessions/1/monitor');
    expect(cards[2]!.getByRole('link', { name: 'Xem điểm Kỳ thi 3' }).getAttribute('href')).toBe('/teacher/sessions/3');
    // Chưa mở, đã hủy, hoặc không ai thi thì chỉ có link ở tên.
    expect([1, 3, 4].map((i) => cards[i]!.getAllByRole('link').length)).toEqual([1, 1, 1]);
});
