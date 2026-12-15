import { expect, test } from 'vitest';
import { hasNoChoice, isChosenOption, isCorrectOption } from './optionKeys';

test('đáp án đúng của câu một đáp án và câu nhiều đáp án', () => {
    expect(isCorrectOption({ correctOption: 1 }, 1)).toBe(true);
    expect(isCorrectOption({ correctOption: 1 }, 0)).toBe(false);
    expect(isCorrectOption({ correctOption: null, correctOptions: [0, 2] }, 2)).toBe(true);
    expect(isCorrectOption({ correctOption: null, correctOptions: [0, 2] }, 1)).toBe(false);
    expect(isCorrectOption({ correctOption: null, correctOptions: null }, 0)).toBe(false);
});

test('lựa chọn của học sinh và câu bỏ trống', () => {
    expect(isChosenOption({ selectedOption: null, selectedOptions: [1, 3] }, 3)).toBe(true);
    expect(isChosenOption({ selectedOption: 2 }, 2)).toBe(true);
    expect(hasNoChoice({ selectedOption: null, selectedOptions: [] })).toBe(true);
    expect(hasNoChoice({ selectedOption: null, selectedOptions: null })).toBe(true);
    expect(hasNoChoice({ selectedOption: null, selectedOptions: [0] })).toBe(false);
    expect(hasNoChoice({ selectedOption: 0 })).toBe(false);
});
