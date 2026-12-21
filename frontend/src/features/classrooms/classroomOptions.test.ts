import { expect, test } from 'vitest';
import { classroomOptions, sameClasses } from './classroomOptions';

test('lớp đang được giao mà đã lưu trữ vẫn hiện tên, không lặp lớp đang dùng', () => {
    const options = classroomOptions(
        [{ id: 1, name: '10A1', memberCount: 40 }],
        [{ id: 1, name: '10A1' }, { id: 2, name: '9B' }],
    );
    expect(options).toEqual([
        { value: 1, label: '10A1 (40 học sinh)' },
        { value: 2, label: '9B (đã lưu trữ)' },
    ]);
});

test('so danh sách lớp không kể thứ tự', () => {
    expect(sameClasses([1, 2], [2, 1])).toBe(true);
    expect(sameClasses([1], [1, 2])).toBe(false);
    expect(sameClasses([1, 3], [1, 2])).toBe(false);
});
