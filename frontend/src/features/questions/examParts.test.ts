import { expect, test } from 'vitest';
import type { QuestionType } from './api';
import { partOf, partPoints, shownParts, splitParts } from './examParts';

const q = (type: QuestionType) => ({ type });

test('khối câu cùng loại liền nhau là một phần, đánh số La Mã theo thứ tự (ADR-0034)', () => {
    const parts = splitParts([q('SINGLE_CHOICE'), q('SINGLE_CHOICE'), q('TRUE_FALSE'), q('SHORT_ANSWER'), q('SHORT_ANSWER')]);
    expect(parts.map((p) => [p.label, p.title, p.first, p.last, p.items.length])).toEqual([
        ['Phần I', 'Câu trắc nghiệm nhiều phương án lựa chọn', 0, 1, 2],
        ['Phần II', 'Câu trắc nghiệm đúng sai', 2, 2, 1],
        ['Phần III', 'Câu trắc nghiệm trả lời ngắn', 3, 4, 2],
    ]);
    expect(partOf(parts, 3)?.label).toBe('Phần III');
});

test('xếp xen kẽ thì mỗi khối là một phần riêng', () => {
    const parts = splitParts([q('SINGLE_CHOICE'), q('SHORT_ANSWER'), q('SINGLE_CHOICE')]);
    expect(parts.map((p) => p.label)).toEqual(['Phần I', 'Phần II', 'Phần III']);
});

test('đề một loại câu hay đề rỗng không chia phần', () => {
    const parts = splitParts([q('SINGLE_CHOICE'), q('SINGLE_CHOICE')]);
    expect(parts).toHaveLength(1);
    expect(partOf(parts, 0)).toBeUndefined();
    expect(splitParts([])).toEqual([]);
});

test('điểm phần cộng điểm các câu; còn câu chưa có điểm thì không tính', () => {
    expect(partPoints([{ earnedPoints: 0.25, maxPoints: 0.25 }, { earnedPoints: 0, maxPoints: 0.25 }])).toEqual({ earned: 0.25, max: 0.5 });
    expect(partPoints([{ earnedPoints: null, maxPoints: 1 }])).toBeNull();
});

test('lọc câu thì bỏ phần không còn câu, giữ nhãn phần của cả đề', () => {
    const a = q('SINGLE_CHOICE');
    const b = q('TRUE_FALSE');
    const c = q('SHORT_ANSWER');
    const groups = shownParts(splitParts([a, b, c]), [c]);
    expect(groups.map((g) => [g.part.label, g.items])).toEqual([['Phần III', [c]]]);
});
