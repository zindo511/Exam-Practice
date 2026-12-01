import { expect, test } from 'vitest';
import { pageTitle } from './useDocumentTitle';

test('tên trang đứng trước tên ứng dụng', () => {
    expect(pageTitle('Thi thử – Giám sát')).toBe('Thi thử – Giám sát · Exam Practice');
});

test('chưa có tên trang thì chỉ có tên ứng dụng', () => {
    expect(pageTitle(undefined)).toBe('Exam Practice');
    expect(pageTitle('  ')).toBe('Exam Practice');
});
