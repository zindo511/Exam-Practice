import { expect, it } from 'vitest';
import { opensIn, timeLeft } from './overviewTime';

const now = new Date('2026-12-28T10:00:00Z');

it.each([
    ['2026-12-30T13:05:00Z', '2 ngày 3 giờ', false],
    ['2026-12-28T11:05:00Z', '1 giờ 5 phút', false],
    ['2026-12-28T10:11:00Z', '11 phút', false],
    ['2026-12-28T10:10:00Z', '10 phút', true],
    ['2026-12-28T10:00:20Z', '1 phút', true],
    ['2026-12-28T10:00:00Z', 'Đang đóng', true],
])('kỳ thi đóng lúc %s còn "%s"', (endAt, text, closingSoon) => {
    expect(timeLeft(endAt, now)).toEqual({ text, closingSoon });
});

it.each([
    ['2026-12-28T10:40:00Z', 'Mở sau 40 phút'],
    ['2026-12-28T09:59:00Z', 'Đang mở'],
    ['2026-12-29T10:00:00Z', null],
])('kỳ thi mở lúc %s: %s', (startAt, text) => {
    expect(opensIn(startAt, now)).toBe(text);
});
