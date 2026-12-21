import { expect, test } from 'vitest';
import type { Subject } from './api';
import { allTopics, subjectQuestionCount, topicOptions, topicPath } from './subjects';

const math: Subject = {
    id: 1,
    name: 'Toán 7',
    topics: [
        { id: 10, subjectId: 1, name: 'Số hữu tỉ', questionCount: 5 },
        { id: 11, subjectId: 1, name: 'Số thực', questionCount: 2 },
    ],
};
const physics: Subject = { id: 2, name: 'Vật lý 12', topics: [] };
const subjects = [math, physics];

test('đường dẫn chuyên đề ghi kèm tên môn', () => {
    expect(topicPath(subjects, 11)).toBe('Toán 7 › Số thực');
    expect(topicPath(subjects, null)).toBeNull();
    expect(topicPath(subjects, 99)).toBeNull();
});

test('mọi chuyên đề kèm tên môn, theo thứ tự cây', () => {
    expect(allTopics(subjects).map((topic) => `${topic.subjectName}/${topic.name}`))
        .toEqual(['Toán 7/Số hữu tỉ', 'Toán 7/Số thực']);
});

test('số câu của môn là tổng các chuyên đề', () => {
    expect(subjectQuestionCount(math)).toBe(7);
    expect(subjectQuestionCount(physics)).toBe(0);
});

test('ô chọn chuyên đề nhóm theo môn và bỏ môn chưa có chuyên đề', () => {
    const options = topicOptions(subjects);
    expect(options.map((group) => group.label)).toEqual(['Toán 7']);
    expect(options.flatMap((group) => group.options.map((option) => option.value))).toEqual([10, 11]);
    expect(options.flatMap((group) => group.options.map((option) => option.search))[0]).toBe('toán 7 số hữu tỉ');
});
