import { renewToken } from './http';
import { getToken } from './token';

/** Một sự kiện SSE: `event` là tên sự kiện (mặc định `message`), `data` là nội dung. */
export type SseEvent = { event: string; data: string };

/**
 * Tách các sự kiện hoàn chỉnh khỏi phần văn bản đã nhận. Sự kiện kết thúc bằng một dòng trống; phần chưa
 * trọn trả về trong `rest` để ghép với lần đọc sau. Dòng chú thích (`: ping`) bị bỏ qua.
 */
export function parseSse(buffer: string): { events: SseEvent[]; rest: string } {
    const normalized = buffer.replace(/\r\n?/g, '\n');
    const blocks = normalized.split('\n\n');
    const rest = blocks.pop() ?? '';
    const events: SseEvent[] = [];
    for (const block of blocks) {
        let event = 'message';
        const data: string[] = [];
        let hasField = false;
        for (const line of block.split('\n')) {
            if (line === '' || line.startsWith(':')) {
                continue;
            }
            const colon = line.indexOf(':');
            const field = colon === -1 ? line : line.slice(0, colon);
            const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '');
            if (field === 'event') {
                event = value;
                hasField = true;
            } else if (field === 'data') {
                data.push(value);
                hasField = true;
            }
        }
        if (hasField) {
            events.push({ event, data: data.join('\n') });
        }
    }
    return { events, rest };
}

/** Thời gian chờ trước khi mở lại sau lần thứ `failures` liên tiếp không kết nối được: 2, 4, 8… tối đa 30 giây. */
export function retryDelayMs(failures: number): number {
    return Math.min(30_000, 2_000 * 2 ** Math.max(0, failures - 1));
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
        const timer = setTimeout(resolve, ms);
        signal.addEventListener('abort', () => {
            clearTimeout(timer);
            resolve();
        }, { once: true });
    });
}

/**
 * Nghe một stream SSE của backend tới khi `signal` bị hủy (ADR-0024). Đọc bằng `fetch` để gửi JWT qua header
 * như mọi API khác (`EventSource` không đặt được header).
 *
 * Stream kết thúc hay rớt mạng thì tự mở lại, chờ tăng dần. Access token hết hạn (401) thì làm mới một lần rồi mở
 * lại (ADR-0029). Lỗi 4xx khác (không có quyền, không có kỳ thi) thì dừng hẳn, vì thử lại cũng vậy.
 */
export async function listenEvents(path: string, onEvent: (event: SseEvent) => void, signal: AbortSignal): Promise<void> {
    let failures = 0;
    let renewed = false;
    while (!signal.aborted) {
        try {
            const token = getToken();
            const response = await fetch(path, {
                headers: {
                    Accept: 'text/event-stream',
                    ...(token === null ? {} : { Authorization: `Bearer ${token}` }),
                },
                signal,
            });
            if (response.status === 401 && token !== null && !renewed && await renewToken(token)) {
                renewed = true;
                continue;
            }
            if (response.status >= 400 && response.status < 500) {
                return;
            }
            if (response.ok && response.body !== null) {
                failures = 0;
                renewed = false;
                await readStream(response.body, onEvent, signal);
            } else {
                failures++;
            }
        } catch {
            if (signal.aborted) {
                return;
            }
            failures++;
        }
        // Server đóng stream bình thường (hết hạn, hoặc đã gửi sự kiện): mở lại ngay sau chút ít.
        await sleep(failures === 0 ? 1_000 : retryDelayMs(failures), signal);
    }
}

async function readStream(body: ReadableStream<Uint8Array>, onEvent: (event: SseEvent) => void, signal: AbortSignal): Promise<void> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    try {
        for (;;) {
            const { value, done } = await reader.read();
            if (done || signal.aborted) {
                return;
            }
            // stream: true để ký tự UTF-8 nhiều byte bị cắt giữa hai đoạn vẫn giải mã đúng.
            const parsed = parseSse(buffer + decoder.decode(value, { stream: true }));
            buffer = parsed.rest;
            parsed.events.forEach(onEvent);
        }
    } finally {
        reader.releaseLock();
    }
}
