// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from 'antd';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { listMySessions, type MySession } from './api';
import { UpcomingList } from './UpcomingList';

vi.mock('./api', async (importOriginal) => ({
    ...await importOriginal<typeof import('./api')>(),
    listMySessions: vi.fn(),
}));

const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

function session(id: number, title: string, extra: Partial<MySession>): MySession {
    return {
        id, title, status: 'OPEN', startAt: inMinutes(-60), endAt: inMinutes(120), durationMinutes: 45,
        resultVisibility: 'SCORE', proctored: false, maxScore: 10, maxAttempts: 1, attemptCount: 0, attemptId: null,
        attemptStatus: null, submittedAt: null, correctCount: null, score: null, joined: true, ...extra,
    };
}

function renderWith(content: MySession[]) {
    vi.mocked(listMySessions).mockResolvedValue({ content, page: 0, size: 20, totalElements: content.length, totalPages: 1 });
    render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <App><MemoryRouter><UpcomingList /></MemoryRouter></App>
        </QueryClientProvider>,
    );
}

beforeEach(() => {
    // jsdom không có matchMedia, mà Ant Design cần.
    vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

const SCHEDULED = { status: 'SCHEDULED', startAt: inMinutes(39.5), endAt: inMinutes(99) } as const;

test('kỳ thi đang diễn ra tách riêng lên đầu, bài đang làm dở trước, kèm thời gian còn lại', async () => {
    renderWith([
        session(1, 'Lý', SCHEDULED),
        session(2, 'Hóa', { endAt: inMinutes(4.5) }),
        session(3, 'Toán', { attemptStatus: 'IN_PROGRESS', attemptId: 9, attemptCount: 1 }),
    ]);

    const live = within(await screen.findByRole('region', { name: 'Đang diễn ra' }));
    const cards = live.getAllByRole('listitem');
    expect(cards.map((card) => card.textContent)).toEqual([
        expect.stringContaining('Toán'),
        expect.stringContaining('Hóa'),
    ]);
    expect(live.getByText('Kỳ thi đóng sau 5 phút')).toBeTruthy();
    expect(live.queryByText('Lý')).toBeNull();
    expect(screen.getByText('Mở sau 40 phút')).toBeTruthy();
});

test('không có kỳ thi đang mở thì không chia nhóm; quá giờ mở mà trang chưa tải lại thì nói theo đồng hồ', async () => {
    renderWith([session(1, 'Lý', { ...SCHEDULED, startAt: inMinutes(-1) })]);
    expect(await screen.findByText('Đã tới giờ mở')).toBeTruthy();
    expect(screen.queryByRole('heading')).toBeNull();
});
