// @vitest-environment jsdom
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAttempt, reportEvent, submitAttempt, type AttemptQuestion, type ReceivedAttempt } from './api';
import { elapsedNow } from './clock';
import { TakeExam } from './TakeExam';

vi.mock('./api', async (importOriginal) => ({
    ...await importOriginal<typeof import('./api')>(),
    getAttempt: vi.fn(() => Promise.reject(new Error('offline'))),
    reportEvent: vi.fn(() => Promise.resolve()),
    saveAnswer: vi.fn(() => Promise.resolve()),
    sendHeartbeat: vi.fn(() => Promise.resolve()),
    submitAttempt: vi.fn(() => new Promise(() => undefined)),
}));
vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ user: null }) }));

const question = {
    questionId: 1, type: 'SINGLE_CHOICE', content: 'Thủ đô của Việt Nam?', options: ['Hà Nội', 'Huế'],
    imageUrl: null, optionImageUrls: null, difficulty: null,
    selectedOption: null, selectedOptions: null, trueFalse: null, textAnswer: null,
} as unknown as AttemptQuestion;

function attempt(proctored: boolean, minutesLeft = 30): ReceivedAttempt {
    const now = Date.now();
    return {
        id: 9, sessionId: 3, title: 'Địa lý', proctored, status: 'IN_PROGRESS',
        deadline: new Date(now + minutesLeft * 60_000).toISOString(), serverTime: new Date(now).toISOString(),
        receivedAt: elapsedNow(), questions: [question],
    } as unknown as ReceivedAttempt;
}

/** jsdom không có Fullscreen API nên giả lập trạng thái và sự kiện của trình duyệt. */
function setFullscreen(on: boolean): void {
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: on ? document.documentElement : null });
    document.dispatchEvent(new Event('fullscreenchange'));
}

function setSupported(supported: boolean): void {
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: supported });
}

function renderExam(data: ReceivedAttempt) {
    render(<QueryClientProvider client={new QueryClient()}><TakeExam attempt={data} /></QueryClientProvider>);
}

const content = () => screen.queryByText('Thủ đô của Việt Nam?');
const gateButton = () => screen.queryByRole('button', { name: /Vào toàn màn hình/ });

describe('TakeExam: màn chắn toàn màn hình', () => {
    beforeEach(() => {
        window.matchMedia ??= vi.fn().mockReturnValue({
            matches: false, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(),
        });
        document.exitFullscreen = vi.fn(() => Promise.resolve());
        document.documentElement.requestFullscreen = vi.fn(() => {
            setFullscreen(true);
            return Promise.resolve();
        });
        setSupported(true);
        setFullscreen(false);
    });

    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
        sessionStorage.clear();
    });

    it('mở trang khi chưa toàn màn hình thì che đề, bấm nút mới hiện', async () => {
        renderExam(attempt(true));

        expect(content()).toBeNull();
        await act(async () => { fireEvent.click(gateButton()!); });

        expect(content()).not.toBeNull();
        expect(gateButton()).toBeNull();
        expect(reportEvent).not.toHaveBeenCalled();
    });

    it('thoát toàn màn hình thì ghi vi phạm và che đề, vào lại vẫn giữ đáp án', async () => {
        setFullscreen(true);
        renderExam(attempt(true));
        fireEvent.click(screen.getByRole('radio', { name: /Hà Nội/ }));

        await act(async () => setFullscreen(false));
        expect(content()).toBeNull();
        expect(reportEvent).toHaveBeenCalledExactlyOnceWith(9, 'FULLSCREEN_EXIT');

        // Phím tắt không được đổi đáp án khi đề đang bị che.
        fireEvent.keyDown(document.body, { key: 'b' });

        await act(async () => setFullscreen(true));
        expect(screen.getByRole<HTMLInputElement>('radio', { name: /Hà Nội/ }).checked).toBe(true);
    });

    it('trình duyệt từ chối thì vẫn che và có hướng dẫn', async () => {
        document.documentElement.requestFullscreen = vi.fn(() => Promise.reject(new TypeError('denied')));
        renderExam(attempt(true));

        await act(async () => { fireEvent.click(gateButton()!); });

        expect(content()).toBeNull();
        expect(screen.getByText(/báo giáo viên để được hỗ trợ/)).toBeTruthy();
    });

    it('không giám sát hoặc trình duyệt không hỗ trợ thì không che', () => {
        renderExam(attempt(false));
        expect(content()).not.toBeNull();
        cleanup();

        setSupported(false);
        renderExam(attempt(true));
        expect(content()).not.toBeNull();
    });

    it('hết giờ khi đang bị che vẫn tự nộp bài', async () => {
        renderExam(attempt(true, 0));

        await vi.waitFor(() => expect(submitAttempt).toHaveBeenCalledExactlyOnceWith(9));
    });

    describe('hết giờ thì hỏi lại hạn nộp trước khi tự nộp', () => {
        /** Bài nằm trong cache như ở AttemptPage, để hạn mới tới được màn làm bài. */
        function Page({ client, initial }: { client: QueryClient; initial: ReceivedAttempt }) {
            const { data } = useQuery({ queryKey: ['attempt', 9], queryFn: () => initial, initialData: initial, staleTime: Infinity }, client);
            return <TakeExam attempt={data} />;
        }
        function renderPage(initial: ReceivedAttempt) {
            const client = new QueryClient();
            render(<QueryClientProvider client={client}><Page client={client} initial={initial} /></QueryClientProvider>);
        }

        it('vừa được cộng giờ thì làm tiếp, hết giờ lần nữa mới nộp', async () => {
            vi.useFakeTimers();
            try {
                vi.mocked(getAttempt).mockImplementationOnce(() => Promise.resolve(attempt(false, 1)));
                vi.mocked(getAttempt).mockImplementationOnce(() => Promise.resolve(attempt(false, 0)));
                renderPage(attempt(false, 0));
                await act(() => vi.advanceTimersByTimeAsync(5_000));

                expect(submitAttempt).not.toHaveBeenCalled();
                expect(screen.getByRole('timer').textContent).toMatch(/^00:5/);
                expect(screen.getByRole<HTMLInputElement>('radio', { name: /Hà Nội/ }).disabled).toBe(false);

                await act(() => vi.advanceTimersByTimeAsync(60_000));
                expect(submitAttempt).toHaveBeenCalledExactlyOnceWith(9);
            } finally {
                vi.useRealTimers();
            }
        });

        it('server không trả lời thì vẫn nộp trong thời gian ân hạn', async () => {
            vi.useFakeTimers();
            try {
                vi.mocked(getAttempt).mockImplementationOnce(() => new Promise(() => undefined));
                renderPage(attempt(false, 0));
                await act(() => vi.advanceTimersByTimeAsync(2_000));

                expect(submitAttempt).toHaveBeenCalledExactlyOnceWith(9);
            } finally {
                vi.useRealTimers();
            }
        });
    });

    it('chỉnh giờ máy giữa lúc làm bài thì đồng hồ không nhảy và không tự nộp', () => {
        vi.useFakeTimers();
        try {
            renderExam(attempt(false));
            vi.setSystemTime(Date.now() + 60 * 60_000);
            act(() => vi.advanceTimersByTime(1000));

            expect(screen.getByLabelText('Còn lại 29:59')).toBeTruthy();
            expect(submitAttempt).not.toHaveBeenCalled();
        } finally {
            vi.useRealTimers();
        }
    });
});
