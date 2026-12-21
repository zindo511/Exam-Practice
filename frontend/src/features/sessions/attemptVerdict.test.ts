import { expect, test } from 'vitest';
import type { AttemptItem } from './api';
import { countVerdicts, formatDuration, scoreByTopic, verdictOf } from './attemptVerdict';

function item(overrides: Partial<AttemptItem>): AttemptItem {
    return {
        questionId: 1,
        position: 1,
        type: 'SINGLE_CHOICE',
        content: 'Câu',
        imageUrl: null,
        options: ['A', 'B'],
        selectedOption: 0,
        textAnswer: null,
        correctOption: 0,
        selectedOptions: null,
        correctOptions: null,
        trueFalse: null,
        correctFlags: null,
        acceptedAnswers: null,
        explanation: null,
        correct: true,
        earnedPoints: 1,
        maxPoints: 1,
        voided: false,
        topicName: null,
        difficulty: null,
        optionImageUrls: null,
        ...overrides,
    };
}

const right = item({});
const wrong = item({ selectedOption: 1, correct: false, earnedPoints: 0 });
const blank = item({ selectedOption: null, correct: false, earnedPoints: 0 });
const voided = item({ selectedOption: null, correct: true, voided: true });

test('câu chưa chọn là bỏ trống khi đã nộp, chưa trả lời khi đang làm; câu hủy tính đúng', () => {
    expect(verdictOf(blank, false)).toBe('blank');
    expect(verdictOf(blank, true)).toBe('pending');
    expect(verdictOf(voided, false)).toBe('voided');
    expect(countVerdicts([right, wrong, blank, voided], false)).toEqual({ right: 2, wrong: 1, blank: 1 });
});

test('gom điểm theo chuyên đề, câu chưa phân loại để cuối (ADR-0035)', () => {
    const scores = scoreByTopic([
        { ...blank, topicName: null },
        { ...right, topicName: 'Hàm số' },
        { ...wrong, topicName: 'Mệnh đề' },
        { ...right, topicName: 'Mệnh đề', earnedPoints: 2, maxPoints: 2 },
    ], false);
    expect(scores).toEqual([
        { topicName: 'Hàm số', questionCount: 1, rightCount: 1, earnedPoints: 1, maxPoints: 1 },
        { topicName: 'Mệnh đề', questionCount: 2, rightCount: 1, earnedPoints: 2, maxPoints: 3 },
        { topicName: null, questionCount: 1, rightCount: 0, earnedPoints: 0, maxPoints: 1 },
    ]);
});

test('thời gian làm bài làm tròn xuống phút', () => {
    expect(formatDuration('2026-12-20T08:00:00Z', '2026-12-20T08:00:40Z')).toBe('dưới 1 phút');
    expect(formatDuration('2026-12-20T08:00:00Z', '2026-12-20T08:42:59Z')).toBe('42 phút');
    expect(formatDuration('2026-12-20T08:00:00Z', '2026-12-20T09:05:00Z')).toBe('1 giờ 5 phút');
    expect(formatDuration('2026-12-20T08:00:00Z', '2026-12-20T10:00:00Z')).toBe('2 giờ');
});
