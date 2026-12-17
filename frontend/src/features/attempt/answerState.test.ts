import { expect, test } from 'vitest';
import { answerState, chooseStatement, correctStatements, isAnswered } from './answerState';

test('trạng thái câu một đáp án, nhiều đáp án, trả lời ngắn', () => {
    expect(answerState(undefined)).toBe('empty');
    expect(answerState(0)).toBe('done');
    expect(answerState([])).toBe('empty');
    expect(answerState([1, 2])).toBe('done');
    expect(answerState('  ')).toBe('empty');
    expect(answerState('Hà Nội')).toBe('done');
});

test('câu đúng sai: chưa chọn ý nào là chưa làm, còn ý trống là làm dở, đủ 4 ý là đã làm', () => {
    expect(answerState({ trueFalse: [null, null, null, null] })).toBe('empty');
    expect(answerState({ trueFalse: [true, null, false, null] })).toBe('partial');
    expect(answerState({ trueFalse: [true, false, false, true] })).toBe('done');
    expect(isAnswered({ trueFalse: [null, null, true, null] })).toBe(true);
});

test('chọn Đúng / Sai cho từng ý, bấm lại là bỏ chọn', () => {
    const first = chooseStatement(undefined, 1, true);
    expect(first).toEqual({ trueFalse: [null, true, null, null] });

    const second = chooseStatement(first, 3, false);
    expect(second).toEqual({ trueFalse: [null, true, null, false] });
    expect(chooseStatement(second, 1, false)).toEqual({ trueFalse: [null, false, null, false] });
    expect(chooseStatement(second, 1, true)).toEqual({ trueFalse: [null, null, null, false] });
    expect(first).toEqual({ trueFalse: [null, true, null, null] });
});

test('đếm ý đúng, ý chưa chọn tính sai', () => {
    const correct = [true, false, true, true];

    expect(correctStatements([true, false, true, true], correct)).toBe(4);
    expect(correctStatements([true, null, false, true], correct)).toBe(2);
    expect(correctStatements(null, correct)).toBe(0);
});
