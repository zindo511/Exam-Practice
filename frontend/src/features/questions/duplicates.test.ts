import { expect, test } from 'vitest';
import type { Question } from './api';
import { markDuplicates, normalizeText } from './duplicates';

const CUBE = ['4', '6', '8', '12'];

function question(id: number, content: string, options: string[]): Question {
    return { id, content, options, correctOption: 0, createdAt: '', updatedAt: '' };
}

test('so text bỏ khoảng trắng thừa, không phân biệt hoa thường', () => {
    expect(normalizeText('  Số mặt của   HÌNH lập phương? ')).toBe('số mặt của hình lập phương?');
});

test('trùng ngân hàng khi cùng nội dung và cùng lựa chọn, không tính thứ tự lựa chọn', () => {
    const existing = question(60, 'Số mặt của hình lập phương?', CUBE);

    const marks = markDuplicates([
        { content: 'số mặt của HÌNH lập phương?', options: ['12', '8', '6', '4'] },
        { content: 'Câu mới', options: CUBE },
        { content: 'Số mặt của hình lập phương?', options: CUBE },
    ], [existing]);

    expect(marks).toEqual([{ kind: 'bank', question: existing }, null, { kind: 'bank', question: existing }]);
});

test('cùng đề bài nhưng lựa chọn khác thì không trùng', () => {
    const existing = question(1, 'Tính giá trị biểu thức sau:', ['$1 + 1$', '$2 + 2$']);

    const marks = markDuplicates([
        { content: 'Tính giá trị biểu thức sau:', options: ['$3 + 3$', '$4 + 4$'] },
        { content: 'Tính giá trị biểu thức sau:', options: ['$5 + 5$', '$6 + 6$'] },
    ], [existing]);

    expect(marks).toEqual([null, null]);
});

test('câu lặp lại trong đoạn dán trỏ về lần xuất hiện đầu tiên', () => {
    const marks = markDuplicates([
        { content: 'Câu một', options: ['A', 'B'] },
        { content: 'Câu hai', options: ['A', 'B'] },
        { content: 'câu  một', options: ['b', 'a'] },
        { content: 'Câu một', options: ['A', 'C'] },
    ], []);

    expect(marks).toEqual([null, null, { kind: 'batch', firstIndex: 0 }, null]);
});

test('câu rỗng không bị đánh dấu trùng', () => {
    expect(markDuplicates([{ content: '', options: [] }, { content: '', options: [] }], [])).toEqual([null, null]);
});
