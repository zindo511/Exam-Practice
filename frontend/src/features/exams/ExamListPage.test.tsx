// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from 'antd';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { listRecentExams, type Exam } from './api';
import { ExamListPage } from './ExamListPage';

vi.mock('./api', async (importOriginal) => ({
    ...await importOriginal<typeof import('./api')>(),
    listRecentExams: vi.fn(),
}));
vi.mock('./folders', async (importOriginal) => ({
    ...await importOriginal<typeof import('./folders')>(),
    listFolders: () => Promise.resolve([{ id: 3, parentId: null, name: 'Lớp 12', examCount: 1 }]),
}));

const EXAM: Exam = {
    id: 8, folderId: 3, title: 'Đề Toán', durationMinutes: 45, questionCount: 6,
    createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-02T00:00:00Z',
};

function renderPage() {
    render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <App><MemoryRouter><ExamListPage /></MemoryRouter></App>
        </QueryClientProvider>,
    );
}

beforeEach(() => {
    // jsdom không có matchMedia và ResizeObserver, mà Ant Design cần.
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

test('màn đầu có các đề sửa gần đây, kèm thư mục của đề', async () => {
    vi.mocked(listRecentExams).mockResolvedValue([EXAM]);
    renderPage();
    const recent = within(await screen.findByRole('region', { name: 'Đề sửa gần đây' }));
    expect(recent.getByRole('link', { name: 'Đề Toán' }).getAttribute('href')).toBe('/teacher/exams/8');
    expect(recent.getByRole('link', { name: 'Lớp 12' }).getAttribute('href')).toBe('/teacher/exams?folder=3');
});

test('chưa có đề nào thì không hiện mục này', async () => {
    vi.mocked(listRecentExams).mockResolvedValue([]);
    renderPage();
    expect(await screen.findByRole('region', { name: 'Thư mục gốc' })).toBeTruthy();
    expect(screen.queryByText('Đề sửa gần đây')).toBeNull();
});
