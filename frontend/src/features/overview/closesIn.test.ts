import { expect, it } from 'vitest';
import { closesIn } from './closesIn';

const now = new Date('2026-12-28T10:00:00Z');

it.each([
    ['2026-12-28T11:05:00Z', 'Đóng sau 1 giờ 5 phút'],
    ['2026-12-28T10:00:20Z', 'Đóng sau 1 phút'],
    ['2026-12-28T10:00:00Z', 'Sắp đóng'],
    ['2026-12-28T09:59:00Z', 'Sắp đóng'],
])('giờ đóng %s thì hiện "%s"', (endAt, text) => {
    expect(closesIn(endAt, now)).toBe(text);
});
