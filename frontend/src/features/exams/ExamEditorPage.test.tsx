// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from 'antd';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { getExam, updateExam, type ExamDetail } from './api';
import { ExamEditorPage } from './ExamEditorPage';

vi.mock('./api', async (importOriginal) => ({
    ...await importOriginal<typeof import('./api')>(),
    getExam: vi.fn(),
    updateExam: vi.fn(),
}));
vi.mock('./folders', async (importOriginal) => ({
    ...await importOriginal<typeof import('./folders')>(),
    listFolders: () => Promise.resolve([]),
}));
// Cột ngân hàng có truy vấn riêng, không liên quan tới thanh lưu.
vi.mock('./QuestionBankPanel', () => ({ QuestionBankPanel: () => null }));

const EXAM = { id: 1, title: 'Đề Toán', durationMinutes: 45, folderId: 1, questions: [] } as unknown as ExamDetail;

beforeEach(() => {
    // jsdom không có matchMedia, mà Ant Design cần.
    vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
});
afterEach(cleanup);

test('thanh lưu: báo thay đổi, nói vì sao chưa lưu được, và hiện lỗi khi lưu hỏng', async () => {
    vi.mocked(getExam).mockResolvedValue(EXAM);
    vi.mocked(updateExam).mockRejectedValue(new Error('Mất kết nối'));
    const router = createMemoryRouter([{ path: '/teacher/exams/:examId', element: <ExamEditorPage /> }], {
        initialEntries: ['/teacher/exams/1'],
    });
    render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <App><RouterProvider router={router} /></App>
        </QueryClientProvider>,
    );

    const save = await screen.findByRole('button', { name: 'Lưu đề' }) as HTMLButtonElement;
    const status = screen.getByText(/^Đã lưu\./);
    expect(save.disabled).toBe(true);

    const title = screen.getByLabelText('Tên đề');
    fireEvent.change(title, { target: { value: '' } });
    expect(status.textContent).toBe('Nhập tên đề');
    expect(save.disabled).toBe(true);

    fireEvent.change(title, { target: { value: 'Đề Toán 2' } });
    expect(status.textContent).toBe('Có thay đổi chưa lưu.');
    fireEvent.click(save);
    expect((await screen.findByRole('alert')).textContent).toContain('Mất kết nối');
});
