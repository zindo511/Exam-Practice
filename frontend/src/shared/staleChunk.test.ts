import { expect, test } from 'vitest';
import { isChunkLoadError, shouldReload } from './staleChunk';

test('nhận ra lỗi tải chunk trên Chrome, Firefox và Safari', () => {
    expect(isChunkLoadError(new TypeError(
        'Failed to fetch dynamically imported module: https://thi.vn/assets/AttemptPage-a1b2.js',
    ))).toBe(true);
    expect(isChunkLoadError(new TypeError(
        'error loading dynamically imported module: https://thi.vn/assets/AttemptPage-a1b2.js',
    ))).toBe(true);
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true);
});

test('nhận ra lỗi Vite không tải được CSS đi kèm trang', () => {
    expect(isChunkLoadError(new Error('Unable to preload CSS for /assets/ExamListPage-a1b2.css'))).toBe(true);
});

test('lỗi khác không phải lỗi tải chunk', () => {
    expect(isChunkLoadError(new TypeError("Cannot read properties of undefined (reading 'id')"))).toBe(false);
    expect(isChunkLoadError('Failed to fetch dynamically imported module')).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
});

test('tải lại nếu chưa tự tải lại lần nào, hoặc lần trước đã lâu', () => {
    expect(shouldReload(null, 1_000_000)).toBe(true);
    expect(shouldReload(1_000_000, 1_000_000 + 60_000)).toBe(true);
});

test('không tải lại nếu vừa tự tải lại, tránh tải lại mãi khi server hỏng', () => {
    expect(shouldReload(1_000_000, 1_000_000 + 2_000)).toBe(false);
});
