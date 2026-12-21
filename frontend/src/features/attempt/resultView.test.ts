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
        trueFalse: null,
        correctFlags: null,
        acceptedAnswers: null,
        earnedPoints: null,
        maxPoints: null,
        explanation: null,
        correct: false,
        voided: false,
        difficulty: null,
        optionImageUrls: null,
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

    expect(countVerdicts(questions)).toEqual({ correct: 1, partial: 0, wrong: 1, blank: 1, voided: 1 });
    expect(questions.filter(needsReview)).toHaveLength(2);
});

test('câu đúng sai: đúng cả 4 ý, đúng một phần, sai hết hoặc bỏ trống (ADR-0034)', () => {
    const trueFalse = (flags: (boolean | null)[] | null, earnedPoints: number, correct = false) => question({
        type: 'TRUE_FALSE',
        options: ['a', 'b', 'c', 'd'],
        correctOption: null,
        correctFlags: [true, false, true, true],
        trueFalse: flags,
        earnedPoints,
        maxPoints: 1,
        correct,
    });

    expect(verdictOf(trueFalse([true, false, true, true], 1, true))).toBe('correct');
    expect(verdictOf(trueFalse([true, null, false, true], 0.25))).toBe('partial');
    expect(verdictOf(trueFalse([false, true, false, false], 0))).toBe('wrong');
    expect(verdictOf(trueFalse(null, 0))).toBe('blank');
    expect(needsReview(trueFalse([true, null, false, true], 0.25))).toBe(true);
    expect(countVerdicts([trueFalse([true, null, false, true], 0.25)]).partial).toBe(1);
});
