import { expect, test } from 'vitest';
import type { Question } from './api';
import { toMarks } from './duplicates';

const existing: Question = {
    id: 60,
    type: 'SINGLE_CHOICE',
    content: 'Số mặt?',
    options: ['4', '6'],
    correctOption: 1,
    correctOptions: null,
    correctFlags: null,
    acceptedAnswers: null,
    imageKey: null,
    imageUrl: null,
    optionImageKeys: null,
    optionImageUrls: null,
    explanation: null,
    topicId: null,
    difficulty: null,
    createdAt: '',
    updatedAt: '',
};

test('chuyển kết quả của backend thành dấu cho từng câu', () => {
    const marks = toMarks(4, [
        { index: 0, existing, duplicateOf: null },
        { index: 3, existing: null, duplicateOf: 1 },
    ]);

    expect(marks).toEqual([{ kind: 'bank', question: existing }, null, null, { kind: 'batch', firstIndex: 1 }]);
});

test('không có kết quả thì không câu nào trùng', () => {
    expect(toMarks(2, [])).toEqual([null, null]);
});

test('bỏ qua vị trí nằm ngoài số câu, ví dụ kết quả cũ khi đoạn dán vừa ngắn đi', () => {
    expect(toMarks(1, [{ index: 5, existing, duplicateOf: null }])).toEqual([null]);
});
