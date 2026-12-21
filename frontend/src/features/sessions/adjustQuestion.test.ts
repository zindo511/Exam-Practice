import { expect, test } from 'vitest';
import type { Question } from '../questions/api';
import { bankExplanationInput, bankInput, sameAsBank } from './adjustQuestion';
import type { SessionQuestion } from './api';

const sessionQuestion: SessionQuestion = {
    id: 3,
    position: 1,
    sourceQuestionId: 9,
    type: 'SINGLE_CHOICE',
    content: '2 + 2 = ?',
    imageUrl: null,
    optionImageUrls: [null, '/api/files/b.png', null],
    options: ['3', '4', '5'],
    correctOption: 0,
    correctOptions: null,
    correctFlags: null,
    acceptedAnswers: null,
    weight: 1,
    explanation: 'Vì 2 + 2 = 4',
    voided: false,
    adjusted: false,
    adjustedAt: null,
};

const bank: Question = {
    id: 9,
    type: 'SINGLE_CHOICE',
    content: '2 + 2 = ?',
    options: ['3', '4', '5'],
    correctOption: 0,
    correctOptions: null,
    correctFlags: null,
    acceptedAnswers: null,
    imageKey: 'abc.svg',
    imageUrl: '/api/files/abc.svg',
    optionImageKeys: [null, 'b.png', null],
    optionImageUrls: [null, '/api/files/b.png', null],
    explanation: 'Vì 2 + 2 = 4',
    topicId: 12,
    difficulty: 'UNDERSTAND',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
};

test('câu gốc giống bản trong kỳ thi thì sửa luôn được', () => {
    expect(sameAsBank(sessionQuestion, bank)).toBe(true);
});

test('câu gốc đã sửa nội dung hoặc đổi chỗ lựa chọn thì không sửa luôn', () => {
    expect(sameAsBank(sessionQuestion, { ...bank, content: '2 + 3 = ?' })).toBe(false);
    expect(sameAsBank(sessionQuestion, { ...bank, options: ['4', '3', '5'] })).toBe(false);
    expect(sameAsBank(sessionQuestion, { ...bank, options: ['3', '4'] })).toBe(false);
});

test('câu gốc đã đổi hình của lựa chọn thì không sửa luôn (ADR-0036)', () => {
    expect(sameAsBank(sessionQuestion, { ...bank, optionImageUrls: null })).toBe(false);
    expect(sameAsBank(sessionQuestion, { ...bank, optionImageUrls: ['/api/files/b.png', null, null] })).toBe(false);
});

test('chỉ đổi đáp án của câu gốc, giữ nội dung, lựa chọn, hình của câu và lựa chọn, lời giải và phân loại', () => {
    expect(bankInput(bank, { correctOption: 1 })).toEqual({
        type: 'SINGLE_CHOICE',
        content: '2 + 2 = ?',
        options: ['3', '4', '5'],
        correctOption: 1,
        imageKey: 'abc.svg',
        optionImageKeys: [null, 'b.png', null],
        explanation: 'Vì 2 + 2 = 4',
        topicId: 12,
        difficulty: 'UNDERSTAND',
    });
    expect(bankInput({ ...bank, type: 'SHORT_ANSWER', options: [] }, { acceptedAnswers: ['4', 'bốn'] })).toEqual({
        type: 'SHORT_ANSWER',
        content: '2 + 2 = ?',
        acceptedAnswers: ['4', 'bốn'],
        imageKey: 'abc.svg',
        explanation: 'Vì 2 + 2 = 4',
        topicId: 12,
        difficulty: 'UNDERSTAND',
    });
});

test('chỉ đổi lời giải của câu gốc, giữ nguyên đáp án và nội dung', () => {
    expect(bankExplanationInput(bank, 'Lời giải mới')).toEqual({
        type: 'SINGLE_CHOICE',
        content: '2 + 2 = ?',
        options: ['3', '4', '5'],
        correctOption: 0,
        imageKey: 'abc.svg',
        optionImageKeys: [null, 'b.png', null],
        explanation: 'Lời giải mới',
        topicId: 12,
        difficulty: 'UNDERSTAND',
    });
    expect(bankExplanationInput({ ...bank, type: 'SHORT_ANSWER', options: [], correctOption: null, acceptedAnswers: ['4'] }, null)).toEqual({
        type: 'SHORT_ANSWER',
        content: '2 + 2 = ?',
        acceptedAnswers: ['4'],
        imageKey: 'abc.svg',
        explanation: null,
        topicId: 12,
        difficulty: 'UNDERSTAND',
    });
});

test('câu đúng sai: sửa đáp án và lời giải giữ nguyên loại câu và 4 ý (ADR-0034)', () => {
    const trueFalseBank: Question = {
        ...bank,
        type: 'TRUE_FALSE',
        options: ['a', 'b', 'c', 'd'],
        correctOption: null,
        correctFlags: [true, false, true, true],
        optionImageKeys: ['a.png', null, null, null],
        optionImageUrls: ['/api/files/a.png', null, null, null],
    };

    expect(bankInput(trueFalseBank, { correctFlags: [false, false, true, true] })).toEqual({
        type: 'TRUE_FALSE',
        content: '2 + 2 = ?',
        options: ['a', 'b', 'c', 'd'],
        correctFlags: [false, false, true, true],
        imageKey: 'abc.svg',
        optionImageKeys: ['a.png', null, null, null],
        explanation: 'Vì 2 + 2 = 4',
        topicId: 12,
        difficulty: 'UNDERSTAND',
    });
    expect(bankExplanationInput(trueFalseBank, 'Lời giải mới')).toMatchObject({
        type: 'TRUE_FALSE',
        correctFlags: [true, false, true, true],
        explanation: 'Lời giải mới',
        topicId: 12,
        difficulty: 'UNDERSTAND',
    });
});
