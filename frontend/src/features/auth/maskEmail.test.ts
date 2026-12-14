import { expect, test } from 'vitest';
import { maskEmail } from './maskEmail';

test('giữ hai ký tự đầu và tên miền', () => {
    expect(maskEmail('nguyenvana@gmail.com')).toBe('ng********@gmail.com');
    expect(maskEmail('  an.le@school.edu.vn ')).toBe('an***@school.edu.vn');
});

test('tên ngắn vẫn che ít nhất một ký tự', () => {
    expect(maskEmail('ab@x.com')).toBe('a*@x.com');
    expect(maskEmail('a@x.com')).toBe('a*@x.com');
});

test('chuỗi không phải email thì giữ nguyên', () => {
    expect(maskEmail('khong-phai-email')).toBe('khong-phai-email');
    expect(maskEmail('@x.com')).toBe('@x.com');
    expect(maskEmail('abc@')).toBe('abc@');
});
