import { expect, test } from 'vitest';
import { initials } from './initials';

test('lấy chữ đầu của từ đầu và từ cuối', () => {
    expect(initials('Nguyễn Văn An')).toBe('NA');
    expect(initials('  đặng   thị  ánh ')).toBe('ĐÁ');
});

test('một từ thì một chữ, rỗng thì dấu hỏi', () => {
    expect(initials('Alice')).toBe('A');
    expect(initials('')).toBe('?');
    expect(initials(null)).toBe('?');
});
