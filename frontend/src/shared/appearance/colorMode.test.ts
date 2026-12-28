import { afterEach, expect, test, vi } from 'vitest';
import { isDark, loadColorMode } from './colorMode';

afterEach(() => vi.unstubAllGlobals());

test('theo thiết bị thì lấy của thiết bị, chọn sáng hoặc tối thì giữ nguyên', () => {
    expect([isDark('system', true), isDark('system', false)]).toEqual([true, false]);
    expect([isDark('light', true), isDark('dark', false)]).toEqual([false, true]);
});

test('lựa chọn đã lưu không hợp lệ hoặc không đọc được thì theo thiết bị', () => {
    vi.stubGlobal('localStorage', { getItem: () => 'dark' });
    expect(loadColorMode()).toBe('dark');
    vi.stubGlobal('localStorage', { getItem: () => 'lạ' });
    expect(loadColorMode()).toBe('system');
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('bị chặn'); } });
    expect(loadColorMode()).toBe('system');
});
