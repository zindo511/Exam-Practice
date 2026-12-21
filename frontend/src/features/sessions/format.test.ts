import { expect, test } from 'vitest';
import {
    formatDateTime,
    formatMaxAttempts,
    formatRelativeRange,
    formatScore,
    formatShuffle,
    formatTimeRange,
    fromLocalInput,
    hasAttemptsLeft,
    suggestedStart,
    toLocalInput,
} from './format';

test('khoảng giờ cùng ngày gộp ngày lại, khác ngày ghi đủ hai mốc', () => {
    const start = new Date(2026, 10, 30, 16, 0).toISOString();
    const sameDay = new Date(2026, 10, 30, 17, 30).toISOString();
    const nextMonth = new Date(2026, 11, 30, 17, 0).toISOString();

    expect(formatTimeRange(start, sameDay)).toEqual(['30/11/2026', '16:00 – 17:30']);
    expect(formatTimeRange(start, nextMonth)).toEqual([formatDateTime(start), `đến ${formatDateTime(nextMonth)}`]);
});

test('giờ gợi ý làm tròn lên mốc 15 phút, cách hiện tại ít nhất 5 phút', () => {
    expect(toLocalInput(suggestedStart(new Date(2026, 10, 26, 14, 2, 30)))).toBe('2026-11-26T14:15');
    expect(toLocalInput(suggestedStart(new Date(2026, 10, 26, 14, 12)))).toBe('2026-11-26T14:30');
    expect(toLocalInput(suggestedStart(new Date(2026, 10, 26, 14, 10)))).toBe('2026-11-26T14:15');
});

test('giờ gợi ý sang ngày sau khi gần nửa đêm', () => {
    expect(toLocalInput(suggestedStart(new Date(2026, 10, 26, 23, 58)))).toBe('2026-11-27T00:15');
});

test('đọc ô giờ theo giờ máy và gửi dạng UTC', () => {
    expect(fromLocalInput('2026-11-26T14:30')).toBe(new Date(2026, 10, 26, 14, 30).toISOString());
});

test('ô giờ rỗng hoặc sai thì không có giá trị', () => {
    expect(fromLocalInput('')).toBeNull();
    expect(fromLocalInput('abc')).toBeNull();
});

test('điểm bỏ số 0 thừa, dùng dấu phẩy', () => {
    expect(formatScore(8.5)).toBe('8,5');
    expect(formatScore(10)).toBe('10');
    expect(formatScore(7.25)).toBe('7,25');
});

test('số lần làm bài: 0 là không giới hạn', () => {
    expect(formatMaxAttempts(1)).toBe('1 lần');
    expect(formatMaxAttempts(0)).toBe('Không giới hạn');
    expect(hasAttemptsLeft(1, 0)).toBe(true);
    expect(hasAttemptsLeft(1, 1)).toBe(false);
    expect(hasAttemptsLeft(3, 2)).toBe(true);
    expect(hasAttemptsLeft(0, 500)).toBe(true);
});

test('tóm tắt chế độ đảo đề', () => {
    expect(formatShuffle(false, false)).toBe('Không đảo');
    expect(formatShuffle(true, false)).toBe('Đảo câu hỏi');
    expect(formatShuffle(false, true)).toBe('Đảo đáp án (TN)');
    expect(formatShuffle(true, true)).toBe('Đảo câu hỏi và đáp án (TN)');
});

test('khoảng giờ cho học sinh nói hôm nay, ngày mai, ngày khác thì kèm thứ', () => {
    const now = new Date(2026, 11, 31, 21, 0);
    const range = (day: number) => formatRelativeRange(
        new Date(2026, 11, day, 22, 0).toISOString(), new Date(2026, 11, day, 23, 0).toISOString(), now,
    );

    expect(range(31)).toBe('Hôm nay, 22:00 – 23:00');
    expect(range(32)).toBe('Ngày mai, 22:00 – 23:00');
    expect(range(28)).toBe('Thứ Hai, 28/12/2026, 22:00 – 23:00');
});
