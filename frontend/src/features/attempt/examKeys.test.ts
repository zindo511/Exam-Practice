import { afterEach, expect, test, vi } from 'vitest';
import { keyAction, loadFlags, saveFlags } from './examKeys';

const plain = { ctrlKey: false, altKey: false, metaKey: false };

test('chữ cái chọn đáp án, không phân biệt hoa thường, chỉ trong số lựa chọn có thật', () => {
    expect(keyAction({ ...plain, key: 'a' }, 4)).toEqual({ kind: 'pick', option: 0 });
    expect(keyAction({ ...plain, key: 'D' }, 4)).toEqual({ kind: 'pick', option: 3 });
    expect(keyAction({ ...plain, key: 'e' }, 4)).toBeNull();
    expect(keyAction({ ...plain, key: 'x' }, 4)).toBeNull();
});

test('mũi tên trái phải chuyển câu', () => {
    expect(keyAction({ ...plain, key: 'ArrowLeft' }, 4)).toEqual({ kind: 'move', delta: -1 });
    expect(keyAction({ ...plain, key: 'ArrowRight' }, 4)).toEqual({ kind: 'move', delta: 1 });
});

test('không chặn phím tắt của trình duyệt', () => {
    expect(keyAction({ ...plain, key: 'c', ctrlKey: true }, 4)).toBeNull();
    expect(keyAction({ ...plain, key: 'ArrowLeft', altKey: true }, 4)).toBeNull();
    expect(keyAction({ ...plain, key: 'a', metaKey: true }, 4)).toBeNull();
});

/** localStorage giả trong bộ nhớ, vì test chạy không có trình duyệt. */
function fakeStorage(): Storage {
    const data = new Map<string, string>();
    return {
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => void data.set(key, value),
        removeItem: (key) => void data.delete(key),
        clear: () => data.clear(),
        key: () => null,
        get length() {
            return data.size;
        },
    };
}

afterEach(() => {
    vi.unstubAllGlobals();
});

test('đánh dấu được lưu riêng theo từng bài làm', () => {
    vi.stubGlobal('localStorage', fakeStorage());

    saveFlags(11, new Set([3, 7]));

    expect(loadFlags(11)).toEqual(new Set([3, 7]));
    expect(loadFlags(12)).toEqual(new Set());
});

test('không đọc được trình duyệt thì coi như chưa đánh dấu câu nào', () => {
    vi.stubGlobal('localStorage', {
        getItem: () => {
            throw new Error('bị chặn');
        },
        setItem: () => {
            throw new Error('bị chặn');
        },
    });

    expect(loadFlags(11)).toEqual(new Set());
    expect(() => saveFlags(11, new Set([1]))).not.toThrow();
});
