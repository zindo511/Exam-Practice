// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from 'antd';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { getResults, getSession, type Session, type SessionStatus } from './api';
import { SessionDetailPage } from './SessionDetailPage';
import { SessionSettingsPage } from './SessionSettingsPage';

vi.mock('./api', async (importOriginal) => ({
    ...await importOriginal<typeof import('./api')>(),
    getSession: vi.fn(),
    getResults: vi.fn(() => new Promise(() => undefined)),
}));
// Bảng điểm có truy vấn riêng; ở đây chỉ cần biết nó đứng ở đâu trong trang.
vi.mock('./SessionResults', () => ({ SessionResults: () => <section aria-label="Bảng điểm" /> }));

function session(status: SessionStatus): Session {
    return {
        id: 7, examId: 1, title: 'Toán 10', accessCode: 'AB12CD', joinOpen: true, status, resultVisibility: 'SCORE',
        proctored: true, shuffleQuestions: false, shuffleOptions: false, maxScore: 10, maxAttempts: 1,
        startAt: '2026-12-01T01:00:00Z', endAt: '2026-12-01T02:00:00Z', durationMinutes: 45, openedAt: null,
        closedAt: null, createdAt: '2026-12-01T00:00:00Z', examUsable: null, participantCount: 5, finishedCount: 3,
        accessMode: 'CODE', classrooms: [], classProgress: null,
    };
}

function renderAt(path: string, status: SessionStatus) {
    vi.mocked(getSession).mockResolvedValue(session(status));
    render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <App>
                <MemoryRouter initialEntries={[path]}>
                    <Routes>
                        <Route path="/teacher/sessions/:sessionId" element={<SessionDetailPage />} />
                        <Route path="/teacher/sessions/:sessionId/settings" element={<SessionSettingsPage />} />
                    </Routes>
                </MemoryRouter>
            </App>
        </QueryClientProvider>,
    );
}

/** Tên các khối theo thứ tự hiện trên trang. */
const blocks = async () => {
    await screen.findByRole('region', { name: 'Thông tin kỳ thi' });
    return screen.getAllByRole('region').map((el) => el.getAttribute('aria-label') ?? 'Mã tham gia');
};

beforeEach(() => {
    // jsdom không có matchMedia, mà Ant Design cần.
    vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
});
afterEach(cleanup);

test('kỳ thi đã kết thúc: bảng điểm lên đầu, mã chỉ còn là thông tin', async () => {
    renderAt('/teacher/sessions/7', 'CLOSED');
    expect(await blocks()).toEqual(['Bảng điểm', 'Thông tin kỳ thi']);
    expect(screen.queryByRole('button', { name: 'Sao chép mã tham gia' })).toBeNull();
    expect(screen.getByText('AB12CD (không còn dùng được)')).toBeTruthy();
});

test('đang mở: mã rồi tới bảng điểm; chưa mở: lịch thi trước bảng điểm', async () => {
    renderAt('/teacher/sessions/7', 'OPEN');
    expect(await blocks()).toEqual(['Mã tham gia', 'Bảng điểm', 'Thông tin kỳ thi']);
    cleanup();
    renderAt('/teacher/sessions/7', 'SCHEDULED');
    expect(await blocks()).toEqual(['Mã tham gia', 'Thông tin kỳ thi', 'Bảng điểm']);
});

test('đã hủy: chỉ còn thông tin, không có lối sang cài đặt', async () => {
    renderAt('/teacher/sessions/7', 'CANCELLED');
    expect(await blocks()).toEqual(['Thông tin kỳ thi']);
    expect(screen.queryByRole('link', { name: 'Đổi cài đặt' })).toBeNull();
});

test('tab Cài đặt vẫn đổi được học sinh xem gì khi kỳ thi đã kết thúc', async () => {
    renderAt('/teacher/sessions/7/settings', 'CLOSED');
    expect(await screen.findByRole('combobox', { name: /Học sinh được xem/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Cài đặt' }).getAttribute('aria-current')).toBe('page');
});

test('mở thẳng bằng link: bảng điểm tải ngay, không đợi kỳ thi tải xong', async () => {
    vi.mocked(getResults).mockClear();
    vi.mocked(getSession).mockReturnValue(new Promise(() => undefined));
    render(
        <QueryClientProvider client={new QueryClient()}>
            <App>
                <MemoryRouter initialEntries={['/teacher/sessions/7']}>
                    <Routes>
                        <Route path="/teacher/sessions/:sessionId" element={<SessionDetailPage />} />
                    </Routes>
                </MemoryRouter>
            </App>
        </QueryClientProvider>,
    );
    await waitFor(() => expect(getResults).toHaveBeenCalledWith(7, 0, null, null));
});

test('vào từ danh sách: trang chi tiết hiện ngay, trang cài đặt vẫn đợi bản mới nhất', async () => {
    vi.mocked(getSession).mockReturnValue(new Promise(() => undefined));
    const open = (path: string) => {
        const client = new QueryClient();
        client.setQueryData(['sessions', 0, 'ALL', ''], {
            content: [session('OPEN')], page: 0, size: 20, totalElements: 1, totalPages: 1,
        });
        render(
            <QueryClientProvider client={client}>
                <App>
                    <MemoryRouter initialEntries={[path]}>
                        <Routes>
                            <Route path="/teacher/sessions/:sessionId" element={<SessionDetailPage />} />
                            <Route path="/teacher/sessions/:sessionId/settings" element={<SessionSettingsPage />} />
                        </Routes>
                    </MemoryRouter>
                </App>
            </QueryClientProvider>,
        );
    };
    open('/teacher/sessions/7');
    expect(screen.getByRole('heading', { level: 1, name: 'Toán 10' })).toBeTruthy();
    cleanup();
    open('/teacher/sessions/7/settings');
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
});
