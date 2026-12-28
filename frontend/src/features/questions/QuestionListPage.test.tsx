// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from 'antd';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { listQuestions, type Question } from './api';
import { QuestionListPage } from './QuestionListPage';

vi.mock('./api', async (importOriginal) => ({
    ...await importOriginal<typeof import('./api')>(),
    listQuestions: vi.fn(),
}));
vi.mock('./subjects', async (importOriginal) => ({
    ...await importOriginal<typeof import('./subjects')>(),
    useSubjects: () => ({ data: [], isError: false }),
}));

function question(id: number, imageUrl: string | null = null): Question {
    return {
        id, type: 'SINGLE_CHOICE', content: `Nội dung ${id}`, options: [`Đáp án ${id}`, 'B', 'C', 'D'], correctOption: 0,
        correctOptions: null, correctFlags: null, acceptedAnswers: null, imageKey: null, imageUrl,
        optionImageKeys: null, optionImageUrls: null, explanation: null, topicId: null, difficulty: null,
        createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z',
    };
}

beforeEach(() => {
    // jsdom không có matchMedia, mà Ant Design cần.
    vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
});
afterEach(cleanup);

test('câu hiện thu gọn; mở từng câu hoặc mở tất cả rồi thu lại từng câu', async () => {
    vi.mocked(listQuestions).mockResolvedValue({
        content: [question(1), question(2, '/anh.png')], page: 0, size: 20, totalElements: 2, totalPages: 1,
    });
    render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <App><MemoryRouter><QuestionListPage /></MemoryRouter></App>
        </QueryClientProvider>,
    );

    expect(await screen.findByText('Nội dung 1')).toBeTruthy();
    expect(screen.queryByText('Đáp án 1')).toBeNull();
    expect(screen.getAllByText('Có hình')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Xem đáp án câu hỏi 1' }));
    expect(screen.getByText('Đáp án 1')).toBeTruthy();
    expect(screen.queryByText('Đáp án 2')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Xem mọi đáp án' }));
    expect(screen.getByText('Đáp án 1')).toBeTruthy();
    expect(screen.getByText('Đáp án 2')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Thu gọn câu hỏi 2' }));
    expect(screen.queryByText('Đáp án 2')).toBeNull();
    expect(screen.getByRole('button', { name: 'Xem đáp án câu hỏi 2' }).getAttribute('aria-expanded')).toBe('false');
});
