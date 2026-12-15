import { expect, test } from 'vitest';
import type { AttemptQuestion } from './api';
import { countVerdicts, needsReview, verdictOf } from './resultView';

function question(overrides: Partial<AttemptQuestion>): AttemptQuestion {
    return {
        questionId: 1,
        position: 1,
        type: 'SINGLE_CHOICE',
        content: 'Câu',
        imageUrl: null,
        options: ['A', 'B'],
        selectedOption: null,
        textAnswer: null,
        correctOption: 0,
        selectedOptions: null,
        correctOptions: null,
        acceptedAnswers: null,
        explanation: null,
        correct: false,
        voided: false,
        ...overrides,
    };
}

test('phân loại đúng, sai, bỏ trống và câu đã hủy', () => {
    expect(verdictOf(question({ selectedOption: 0, correct: true }))).toBe('correct');
    expect(verdictOf(question({ selectedOption: 1 }))).toBe('wrong');
    expect(verdictOf(question({ type: 'SHORT_ANSWER', textAnswer: 'Huế' }))).toBe('wrong');
    expect(verdictOf(question({}))).toBe('blank');
    expect(verdictOf(question({ voided: true, correct: true }))).toBe('voided');
});

test('đếm theo kết quả và chọn câu cần xem lại', () => {
    const questions = [
        question({ selectedOption: 0, correct: true }),
        question({ selectedOption: 1 }),
        question({}),
        question({ voided: true, correct: true }),
    ];

    expect(countVerdicts(questions)).toEqual({ correct: 1, wrong: 1, blank: 1, voided: 1 });
    expect(questions.filter(needsReview)).toHaveLength(2);
});
