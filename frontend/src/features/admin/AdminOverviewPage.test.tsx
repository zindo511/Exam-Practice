// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from 'antd';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AdminOverviewPage } from './AdminOverviewPage';
import { changeUserStatus, listAllSessions, listUsers, type AdminUser } from './api';

vi.mock('./api', async (importOriginal) => ({
    ...await importOriginal<typeof import('./api')>(),
    listUsers: vi.fn(),
    listAllSessions: vi.fn(),
    changeUserStatus: vi.fn(),
    getUserStats: () => Promise.resolve({ students: 120, teachers: 8, admins: 1, pending: 1, locked: 0 }),
    getExamDesignStats: () => Promise.resolve({ exams: 12, questions: 240 }),
    getSessionStats: () => Promise.resolve({ scheduled: 0, open: 0, closed: 9, cancelled: 1 }),
}));

const page = <T,>(content: T[]) => ({ content, page: 0, size: 20, totalElements: content.length, totalPages: 1 });

const TEACHER: AdminUser = {
    id: 5, username: 'lan', fullName: 'Cô Lan', email: null, role: 'TEACHER', status: 'PENDING', createdAt: '2026-12-01T00:00:00Z',
};

beforeEach(() => {
    // jsdom không có matchMedia, mà Ant Design cần.
    vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

test('duyệt tài khoản ngay trên trang tổng quan, xong thì khung chờ duyệt biến mất', async () => {
    vi.mocked(listAllSessions).mockResolvedValue(page([]));
    vi.mocked(listUsers).mockResolvedValue(page([TEACHER]));
    vi.mocked(changeUserStatus).mockResolvedValue({ ...TEACHER, status: 'ACTIVE' });
    render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <App><MemoryRouter><AdminOverviewPage /></MemoryRouter></App>
        </QueryClientProvider>,
    );

    const pending = within(await screen.findByRole('region', { name: 'Chờ duyệt' }));
    expect(screen.getByText('1 tài khoản chờ duyệt')).toBeTruthy();

    vi.mocked(listUsers).mockResolvedValue(page([]));
    fireEvent.click(pending.getByRole('button', { name: 'Duyệt Cô Lan' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Chờ duyệt' })).toBeNull(), { timeout: 10_000 });
    expect(changeUserStatus).toHaveBeenCalledWith(5, 'approve');
    expect(screen.getByText('Không có kỳ thi nào đang mở')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Học sinh/ }).getAttribute('href')).toBe('/admin/users?role=STUDENT');
});
