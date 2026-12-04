import { describe, expect, it } from 'vitest';
import { formatSpan, timingNote } from './sessionTiming';

const at = (hhmm: string) => new Date(`2026-12-05T${hhmm}:00`);

describe('formatSpan', () => {
    it('ghi phút, giờ, ngày', () => {
        expect(formatSpan(45)).toBe('45 phút');
        expect(formatSpan(60)).toBe('1 giờ');
        expect(formatSpan(90)).toBe('1 giờ 30 phút');
        expect(formatSpan(1440 + 180)).toBe('1 ngày 3 giờ');
    });
});

describe('timingNote', () => {
    it('không có gì khi thiếu giờ hoặc giờ đóng không sau giờ mở', () => {
        expect(timingNote(null, at('10:00'), 45)).toBeNull();
        expect(timingNote(at('10:00'), at('10:00'), 45)).toBeNull();
    });

    it('chỉ ghi thời gian mở khi chưa chọn đề', () => {
        expect(timingNote(at('08:00'), at('09:30'), null)).toEqual({ text: 'Kỳ thi mở 1 giờ 30 phút.', warning: false });
    });

    it('ghi giờ bắt đầu muộn nhất để có đủ thời lượng', () => {
        const note = timingNote(at('08:00'), at('09:00'), 45);
        expect(note?.warning).toBe(false);
        expect(note?.text).toBe('Kỳ thi mở 1 giờ. Học sinh cần bắt đầu trước 08:15 để có đủ 45 phút.');
    });

    it('cảnh báo khi kỳ thi mở ngắn hơn thời lượng đề', () => {
        const note = timingNote(at('08:00'), at('08:30'), 45);
        expect(note?.warning).toBe(true);
        expect(note?.text).toContain('bài sẽ tự nộp khi kỳ thi đóng');
    });
});
