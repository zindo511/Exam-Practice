import { expect, test } from 'vitest';
import { questionLayout, visibleLength } from './questionLayout';

const base = { type: 'SINGLE_CHOICE' as const, content: 'Câu', imageUrl: null, options: ['1', '2', '3', '4'] };

test('câu có hình và câu có đề dài đặt đề cạnh đáp án', () => {
    expect(questionLayout({ ...base, imageUrl: '/api/files/a.png' })).toBe('split');
    expect(questionLayout({ ...base, type: 'TRUE_FALSE', imageUrl: '/api/files/a.png' })).toBe('split');
    expect(questionLayout({ ...base, type: 'TRUE_FALSE', content: 'chữ '.repeat(60) })).toBe('split');
    expect(questionLayout({ ...base, content: 'chữ '.repeat(150) })).toBe('split');
});

test('lựa chọn ngắn xếp hai cột; có một lựa chọn dài thì một cột', () => {
    expect(questionLayout(base)).toBe('grid');
    expect(questionLayout({ ...base, options: ['ngắn', 'dài '.repeat(20)] })).toBe('single');
    expect(questionLayout({ ...base, type: 'SHORT_ANSWER', options: [] })).toBe('single');
});

test('câu đúng sai có đề ngắn để một cột, bốn ý không xếp hai cột', () => {
    expect(questionLayout({ ...base, type: 'TRUE_FALSE' })).toBe('single');
});

test('độ dài tính theo phần hiện ra, không theo mã LaTeX', () => {
    expect(visibleLength('$\\frac{1}{2}$')).toBe(3);
    expect(visibleLength('$\\begin{cases} x + 3y < 0 \\\\ 2x + y + 4 > 0 \\end{cases}$.')).toBe(16);
    expect(questionLayout({ ...base, options: ['$\\overrightarrow{AB} = \\left( \\frac{1}{2}; \\sqrt{3} \\right)$', '1'] })).toBe('grid');
});
