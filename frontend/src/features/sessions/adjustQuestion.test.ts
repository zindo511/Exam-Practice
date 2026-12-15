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
    options: ['3', '4', '5'],
    correctOption: 0,
    correctOptions: null,
    acceptedAnswers: null,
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
    acceptedAnswers: null,
    imageKey: 'abc.svg',
    imageUrl: '/api/files/abc.svg',
    explanation: 'Vì 2 + 2 = 4',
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

test('chỉ đổi đáp án của câu gốc, giữ nội dung, lựa chọn, hình và lời giải', () => {
    expect(bankInput(bank, { correctOption: 1 })).toEqual({
        type: 'SINGLE_CHOICE',
        content: '2 + 2 = ?',
        options: ['3', '4', '5'],
        correctOption: 1,
        imageKey: 'abc.svg',
        explanation: 'Vì 2 + 2 = 4',
    });
    expect(bankInput({ ...bank, type: 'SHORT_ANSWER', options: [] }, { acceptedAnswers: ['4', 'bốn'] })).toEqual({
        type: 'SHORT_ANSWER',
        content: '2 + 2 = ?',
        acceptedAnswers: ['4', 'bốn'],
        imageKey: 'abc.svg',
        explanation: 'Vì 2 + 2 = 4',
    });
});

test('chỉ đổi lời giải của câu gốc, giữ nguyên đáp án và nội dung', () => {
    expect(bankExplanationInput(bank, 'Lời giải mới')).toEqual({
        type: 'SINGLE_CHOICE',
        content: '2 + 2 = ?',
        options: ['3', '4', '5'],
        correctOption: 0,
        imageKey: 'abc.svg',
        explanation: 'Lời giải mới',
    });
    expect(bankExplanationInput({ ...bank, type: 'SHORT_ANSWER', options: [], correctOption: null, acceptedAnswers: ['4'] }, null)).toEqual({
        type: 'SHORT_ANSWER',
        content: '2 + 2 = ?',
        acceptedAnswers: ['4'],
        imageKey: 'abc.svg',
        explanation: null,
    });
});
