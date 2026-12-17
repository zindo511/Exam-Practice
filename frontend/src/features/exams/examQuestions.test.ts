import { expect, test } from 'vitest';
import {
    addQuestion,
    MAX_QUESTIONS,
    moveQuestion,
    moveTo,
    pointsOf,
    removeQuestion,
    replaceQuestion,
    sameEntries,
    setTypeWeight,
    setWeight,
    totalWeight,
    typeWeights,
    type DraftQuestion,
} from './examQuestions';

function question(id: number, type: DraftQuestion['type'] = 'SINGLE_CHOICE', weight = 1): DraftQuestion {
    return {
        id,
        type,
        content: `Câu ${id}`,
        imageUrl: null,
        options: ['A', 'B'],
        correctOption: 0,
        acceptedAnswers: null,
        explanation: null,
        weight,
    };
}

const ids = (questions: DraftQuestion[]) => questions.map((q) => q.id);

test('thêm vào cuối đề', () => {
    expect(ids(addQuestion([question(1), question(2)], question(3)))).toEqual([1, 2, 3]);
});

test('không thêm câu đã có', () => {
    const questions = [question(1), question(2)];

    expect(addQuestion(questions, question(1))).toBe(questions);
});

test('không thêm khi đề đã đủ câu', () => {
    const full = Array.from({ length: MAX_QUESTIONS }, (_, i) => question(i + 1));

    expect(addQuestion(full, question(999))).toBe(full);
});

test('bỏ đúng câu được chọn', () => {
    expect(ids(removeQuestion([question(1), question(2), question(3)], 2))).toEqual([1, 3]);
});

test('đưa câu lên và xuống', () => {
    const questions = [question(1), question(2), question(3)];

    expect(ids(moveQuestion(questions, 1, -1))).toEqual([2, 1, 3]);
    expect(ids(moveQuestion(questions, 1, 1))).toEqual([1, 3, 2]);
    expect(ids(questions)).toEqual([1, 2, 3]);
});

test('câu đầu không lên được, câu cuối không xuống được', () => {
    const questions = [question(1), question(2)];

    expect(moveQuestion(questions, 0, -1)).toBe(questions);
    expect(moveQuestion(questions, 1, 1)).toBe(questions);
    expect(moveQuestion([], 0, 1)).toEqual([]);
});

test('kéo thả chuyển câu tới vị trí mới, các câu giữa dồn theo', () => {
    const questions = [question(1), question(2), question(3), question(4)];

    expect(ids(moveTo(questions, 0, 2))).toEqual([2, 3, 1, 4]);
    expect(ids(moveTo(questions, 3, 1))).toEqual([1, 4, 2, 3]);
    expect(ids(questions)).toEqual([1, 2, 3, 4]);
});

test('thả tại chỗ hoặc ngoài danh sách thì giữ nguyên', () => {
    const questions = [question(1), question(2)];

    expect(moveTo(questions, 1, 1)).toBe(questions);
    expect(moveTo(questions, -1, 0)).toBe(questions);
    expect(moveTo(questions, 0, 5)).toBe(questions);
});

test('so thứ tự và trọng số câu', () => {
    const entries = (...pairs: [number, number][]) => pairs.map(([questionId, weight]) => ({ questionId, weight }));

    expect(sameEntries(entries([1, 1], [2, 1]), entries([1, 1], [2, 1]))).toBe(true);
    expect(sameEntries(entries([1, 1], [2, 1]), entries([2, 1], [1, 1]))).toBe(false);
    expect(sameEntries(entries([1, 1], [2, 1]), entries([1, 1], [2, 4]))).toBe(false);
    expect(sameEntries(entries([1, 1]), entries([1, 1], [2, 1]))).toBe(false);
});

test('thay câu vừa sửa, giữ nguyên vị trí và trọng số', () => {
    const { weight: _, ...edited } = { ...question(2), content: 'Câu 2 đã sửa', imageUrl: '/files/a.png' };

    const result = replaceQuestion([question(1), question(2, 'SINGLE_CHOICE', 4), question(3)], edited);

    expect(ids(result)).toEqual([1, 2, 3]);
    expect(result[1]).toEqual({ ...edited, weight: 4 });
});

test('câu mới thêm có trọng số 1', () => {
    const { weight: _, ...bank } = question(3);

    expect(addQuestion([question(1, 'SINGLE_CHOICE', 4)], bank)[1]!.weight).toBe(1);
});

test('đặt trọng số một câu hoặc mọi câu cùng loại', () => {
    const questions = [question(1), question(2, 'TRUE_FALSE'), question(3), question(4, 'TRUE_FALSE')];

    expect(setWeight(questions, 2, 3).map((q) => q.weight)).toEqual([1, 3, 1, 1]);
    expect(setTypeWeight(questions, 'TRUE_FALSE', 4).map((q) => q.weight)).toEqual([1, 4, 1, 4]);
});

test('trọng số theo loại câu, theo thứ tự xuất hiện; khác nhau thì null', () => {
    const questions = [question(1, 'TRUE_FALSE', 4), question(2), question(3, 'TRUE_FALSE', 4), question(4, 'SINGLE_CHOICE', 2)];

    expect(typeWeights(questions)).toEqual([
        { type: 'TRUE_FALSE', count: 2, weight: 4 },
        { type: 'SINGLE_CHOICE', count: 2, weight: null },
    ]);
});

test('điểm quy đổi như đề Toán THPT: trọng số 1 / 4 / 2, tổng 40, thang 10', () => {
    const questions = [
        ...Array.from({ length: 12 }, (_, i) => question(i + 1, 'SINGLE_CHOICE', 1)),
        ...Array.from({ length: 4 }, (_, i) => question(i + 13, 'TRUE_FALSE', 4)),
        ...Array.from({ length: 6 }, (_, i) => question(i + 17, 'SHORT_ANSWER', 2)),
    ];
    const total = totalWeight(questions);

    expect(total).toBe(40);
    expect(pointsOf(1, total)).toBe(0.25);
    expect(pointsOf(4, total)).toBe(1);
    expect(pointsOf(2, total)).toBe(0.5);
    expect(pointsOf(1, 3)).toBe(3.33);
    expect(pointsOf(1, 0)).toBe(0);
});
