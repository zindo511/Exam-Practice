import { expect, test } from 'vitest';
import { safeNext, withNext } from './nextPath';

test('nhận đường dẫn trong ứng dụng', () => {
    expect(safeNext('/join/K7Q2MX')).toBe('/join/K7Q2MX');
    expect(safeNext('/student?tab=history')).toBe('/student?tab=history');
});

test('bỏ đường dẫn dẫn sang trang web khác', () => {
    expect(safeNext(null)).toBeNull();
    expect(safeNext('')).toBeNull();
    expect(safeNext('https://evil.example')).toBeNull();
    expect(safeNext('//evil.example')).toBeNull();
    expect(safeNext('/\\evil.example')).toBeNull();
    expect(safeNext('join/K7Q2MX')).toBeNull();
});

test('gắn next đã mã hóa vào đường dẫn', () => {
    expect(withNext('/login', '/join/K7Q2MX')).toBe('/login?next=%2Fjoin%2FK7Q2MX');
    expect(withNext('/login', null)).toBe('/login');
});
