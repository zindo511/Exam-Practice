// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from 'antd';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listClassrooms, type Classroom } from '../classrooms/api';
import { countQuestions } from '../questions/api';
import { listTopSessions, type Session, type SessionStatus } from '../sessions/api';
import { TeacherOverviewPage } from './TeacherOverviewPage';

vi.mock('../sessions/api', async (importOriginal) => ({
    ...await importOriginal<typeof import('../sessions/api')>(),
    listTopSessions: vi.fn(),
}));
vi.mock('../classrooms/api', async (importOriginal) => ({
    ...await importOriginal<typeof import('../classrooms/api')>(),
    listClassrooms: vi.fn(),
}));
vi.mock('../questions/api', async (importOriginal) => ({
    ...await importOriginal<typeof import('../questions/api')>(),
    countQuestions: vi.fn(),
}));

function session(id: number, status: SessionStatus, title: string, extra: Partial<Session> = {}): Session {
    const hour = 3_600_000;
    return {
        id, examId: 1, title, accessCode: `MA${id}`, joinOpen: true, status, resultVisibility: 'SCORE', proctored: true,
        shuffleQuestions: false, shuffleOptions: false, maxScore: 10, maxAttempts: 1,
        startAt: new Date(Date.now() - hour).toISOString(), endAt: new Date(Date.now() + hour).toISOString(),
        durationMinutes: 45, openedAt: null, closedAt: null, createdAt: new Date().toISOString(),
        examUsable: status === 'SCHEDULED' ? true : null, participantCount: 5, finishedCount: 3,
        accessMode: 'CODE', classrooms: [], classProgress: null, ...extra,
    };
}

function classroom(id: number, name: string, pendingCount: number): Classroom {
    return {
        id, name, pendingCount, joinCode: 'ABCDEFGH', joinOpen: true, archived: false, memberCount: 30,
        createdAt: new Date().toISOString(),
    };
}

function serve(sessions: Session[], classrooms: Classroom[] = [], questions = 10) {
    vi.mocked(listTopSessions).mockImplementation((status) => Promise.resolve(sessions.filter((s) => s.status === status)));
    vi.mocked(listClassrooms).mockResolvedValue(classrooms);
    vi.mocked(countQuestions).mockResolvedValue(questions);
}

function renderPage() {
    render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <App><MemoryRouter><TeacherOverviewPage /></MemoryRouter></App>
        </QueryClientProvider>,
    );
}

const block = (name: string) => screen.findByRole('region', { name });

describe('TeacherOverviewPage', () => {
    beforeEach(() => {
        // jsdom không có matchMedia, mà Ant Design cần.
        vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
    });
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('kỳ thi đang mở có số đã nộp và nút vào màn giám sát', async () => {
        serve([session(7, 'OPEN', 'Toán 10')]);
        renderPage();

        const open = within(await block('Đang thi'));
        expect(open.getByRole('link', { name: /Giám sát/ }).getAttribute('href')).toBe('/teacher/sessions/7/monitor');
        expect(open.getByText('3/5')).toBeTruthy();
        expect(open.getByText('Còn 2 em chưa nộp')).toBeTruthy();
        expect(open.getByText('1 giờ')).toBeTruthy();
        expect(open.queryByText('Sắp hết giờ')).toBeNull();
        expect(screen.getByText('1 kỳ thi đang mở')).toBeTruthy();
    });

    it('gần tới giờ đóng thì báo bằng chữ, không chỉ bằng màu', async () => {
        serve([session(7, 'OPEN', 'Toán 10', { endAt: new Date(Date.now() + 5 * 60_000).toISOString() })]);
        renderPage();

        expect(within(await block('Đang thi')).getByText('Sắp hết giờ')).toBeTruthy();
    });

    it('việc cần xử lý: lớp có người chờ duyệt và kỳ thi có đề không còn dùng được', async () => {
        serve(
            [session(1, 'SCHEDULED', 'Lý 11', { examUsable: false }), session(2, 'SCHEDULED', 'Hóa 12')],
            [classroom(3, '12A1', 2), classroom(4, '12A2', 0)],
        );
        renderPage();

        const links = within(await block('Cần xử lý')).getAllByRole('link');
        expect(links.map((link) => link.getAttribute('href'))).toEqual(['/teacher/sessions/1', '/teacher/classrooms/3']);
        expect(links[1]!.textContent).toContain('2 học sinh chờ duyệt');
    });

    it('không có gì đang thi hay cần xử lý thì ẩn hai khối đó', async () => {
        serve([session(1, 'SCHEDULED', 'Lý 11')], [classroom(4, '12A2', 0)]);
        renderPage();

        expect(within(await block('Sắp tới')).getByText('Lý 11')).toBeTruthy();
        expect(within(await block('Vừa kết thúc')).getByText('Chưa có kỳ thi nào kết thúc')).toBeTruthy();
        expect(screen.queryByRole('region', { name: 'Đang thi' })).toBeNull();
        expect(screen.queryByRole('region', { name: 'Cần xử lý' })).toBeNull();
    });

    it('giáo viên mới chỉ thấy màn bắt đầu, không có khung trống', async () => {
        serve([], [], 0);
        renderPage();

        expect(await screen.findByText('Bắt đầu với Exam Practice')).toBeTruthy();
        await vi.waitFor(() => expect(document.querySelector('.ant-skeleton')).toBeNull());
        expect(screen.queryByRole('region', { name: 'Sắp tới' })).toBeNull();
    });

    it('một phần tải lỗi thì báo lỗi mà vẫn hiện các phần còn lại', async () => {
        serve([session(7, 'OPEN', 'Toán 10')]);
        vi.mocked(listClassrooms).mockRejectedValue(new Error('Mất mạng'));
        renderPage();

        expect(await block('Đang thi')).toBeTruthy();
        expect(screen.getByText(/Mất mạng/)).toBeTruthy();
    });
});
