import { expect, test } from 'vitest';
import { questionLayout, visibleLength } from './questionLayout';

const base = { type: 'SINGLE_CHOICE' as const, content: 'Câu', imageUrl: null, options: ['1', '2', '3', '4'] };

test('câu có hình, câu đúng sai và câu có đề dài đặt đề cạnh đáp án', () => {
    expect(questionLayout({ ...base, imageUrl: '/api/files/a.png' })).toBe('split');
    expect(questionLayout({ ...base, type: 'TRUE_FALSE' })).toBe('split');
    expect(questionLayout({ ...base, content: 'chữ '.repeat(150) })).toBe('split');
});

test('lựa chọn ngắn xếp hai cột; có một lựa chọn dài thì một cột', () => {
    expect(questionLayout(base)).toBe('grid');
    expect(questionLayout({ ...base, options: ['ngắn', 'dài '.repeat(20)] })).toBe('single');
    expect(questionLayout({ ...base, type: 'SHORT_ANSWER', options: [] })).toBe('single');
});

test('độ dài tính theo phần hiện ra, không theo mã LaTeX', () => {
    expect(visibleLength('$\\frac{1}{2}$')).toBe(3);
    expect(questionLayout({ ...base, options: ['$\\overrightarrow{AB} = \\left( \\frac{1}{2}; \\sqrt{3} \\right)$', '1'] })).toBe('grid');
});
