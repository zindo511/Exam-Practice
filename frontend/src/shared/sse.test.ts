import { expect, test } from 'vitest';
import { parseSse, retryDelayMs } from './sse';

test('tách sự kiện có tên, bỏ dòng chú thích', () => {
    const { events, rest } = parseSse(': ping\n\nevent:exam_opened\ndata:\n\n');
    expect(events).toEqual([{ event: 'exam_opened', data: '' }]);
    expect(rest).toBe('');
});

test('sự kiện chưa trọn được giữ lại để ghép với lần đọc sau', () => {
    const first = parseSse('event:exam_op');
    expect(first.events).toEqual([]);
    const second = parseSse(first.rest + 'ened\ndata: 7\n\n');
    expect(second.events).toEqual([{ event: 'exam_opened', data: '7' }]);
});

test('không có tên sự kiện thì là message; nhiều dòng data nối bằng xuống dòng', () => {
    const { events } = parseSse('data: a\ndata: b\n\n');
    expect(events).toEqual([{ event: 'message', data: 'a\nb' }]);
});

test('chấp nhận xuống dòng kiểu Windows', () => {
    const { events } = parseSse('event: exam_cancelled\r\ndata:\r\n\r\n');
    expect(events).toEqual([{ event: 'exam_cancelled', data: '' }]);
});

test('chờ mở lại tăng dần từ 2 tới 30 giây', () => {
    expect(retryDelayMs(1)).toBe(2_000);
    expect(retryDelayMs(2)).toBe(4_000);
    expect(retryDelayMs(4)).toBe(16_000);
    expect(retryDelayMs(10)).toBe(30_000);
});
