import { expect, test } from 'vitest';
import type { Question } from './api';
import { markDuplicates, normalizeContent } from './duplicates';

function question(id: number, content: string): Question {
    return { id, content, options: ['A', 'B'], correctOption: 0, createdAt: '', updatedAt: '' };
}

test('so nội dung bỏ khoảng trắng thừa, không phân biệt hoa thường', () => {
    expect(normalizeContent('  Số mặt của   HÌNH lập phương? ')).toBe('số mặt của hình lập phương?');
});

test('câu đã có trong ngân hàng được đánh dấu bank, kể cả khi lặp lại trong đoạn dán', () => {
    const existing = question(60, 'Số mặt của hình lập phương?');

    const marks = markDuplicates([
        { content: 'số mặt của HÌNH lập phương?' },
        { content: 'Câu mới' },
        { content: 'Số mặt của hình lập phương?' },
    ], [existing]);

    expect(marks).toEqual([{ kind: 'bank', question: existing }, null, { kind: 'bank', question: existing }]);
});

test('câu lặp lại trong đoạn dán trỏ về lần xuất hiện đầu tiên', () => {
    const marks = markDuplicates([
        { content: 'Câu một' },
        { content: 'Câu hai' },
        { content: 'câu  một' },
        { content: 'Câu một' },
    ], []);

    expect(marks).toEqual([null, null, { kind: 'batch', firstIndex: 0 }, { kind: 'batch', firstIndex: 0 }]);
});

test('câu rỗng không bị đánh dấu trùng', () => {
    expect(markDuplicates([{ content: '' }, { content: '' }], [])).toEqual([null, null]);
});
