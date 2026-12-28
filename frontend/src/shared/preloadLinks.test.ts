// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { preloadLinks } from './preloadLinks';

const exams = vi.fn(async () => ({}));
const session = vi.fn(async () => Promise.reject(new Error('mất mạng')));
let stop: () => void;

beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '<a id="exams" href="/teacher/exams"><span>Đề thi</span></a>'
        + '<a id="session" href="/teacher/sessions/7">Kỳ thi</a><a id="out" href="https://example.com/teacher/exams">Ngoài</a>';
    stop = preloadLinks([{
        path: '/teacher',
        children: [{ path: 'exams', lazy: exams }, { path: 'sessions/:id', lazy: session }],
    }]);
});

afterEach(() => {
    stop();
    vi.useRealTimers();
    vi.clearAllMocks();
});

const over = (selector: string) =>
    document.querySelector(selector)!.dispatchEvent(new Event('pointerover', { bubbles: true }));

test('dừng chuột trên link thì tải trang đích, lướt qua thì không', () => {
    over('#session');
    vi.advanceTimersByTime(30);
    over('#exams span');
    vi.advanceTimersByTime(200);
    expect(exams).toHaveBeenCalledTimes(1);
    expect(session).not.toHaveBeenCalled();
});

test('link ra ngoài thì bỏ qua; tải lỗi thì im lặng; focus bằng bàn phím cũng tải', async () => {
    over('#out');
    vi.advanceTimersByTime(200);
    expect(exams).not.toHaveBeenCalled();

    document.querySelector('#session')!.dispatchEvent(new Event('focusin', { bubbles: true }));
    await vi.advanceTimersByTimeAsync(200);
    expect(session).toHaveBeenCalledTimes(1);
});
