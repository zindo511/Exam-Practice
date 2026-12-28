import { afterEach, expect, test, vi } from 'vitest';
import { color } from '../../tokens';
import { contrast } from '../contrast';
import { loadSeasonChoice, paletteOf, resolveSeason, SEASON_PALETTES, seasonOf } from './seasons';

afterEach(() => vi.unstubAllGlobals());

test('mỗi tháng thuộc đúng một mùa', () => {
    const seasons = Array.from({ length: 12 }, (_, month) => seasonOf(new Date(2027, month, 15)));
    expect(seasons).toEqual([
        'winter', 'spring', 'spring', 'spring', 'summer', 'summer',
        'summer', 'autumn', 'autumn', 'autumn', 'winter', 'winter',
    ]);
});

test('tự động theo ngày, chọn mùa thì giữ mùa đó, tắt thì về màu gốc', () => {
    const june = new Date(2027, 5, 1);
    expect(resolveSeason('auto', june)).toBe('summer');
    expect(resolveSeason('winter', june)).toBe('winter');
    expect(resolveSeason('off', june)).toBeNull();
    expect(paletteOf(null).primary).toBe(color.primary);
});

test('lựa chọn đã lưu không hợp lệ hoặc không đọc được thì là tự động', () => {
    vi.stubGlobal('localStorage', { getItem: () => 'autumn' });
    expect(loadSeasonChoice()).toBe('autumn');
    vi.stubGlobal('localStorage', { getItem: () => 'mùa lạ' });
    expect(loadSeasonChoice()).toBe('auto');
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('bị chặn'); } });
    expect(loadSeasonChoice()).toBe('auto');
});

test.each(Object.entries(SEASON_PALETTES))('màu mùa %s đạt tương phản 4.5:1', (_, palette) => {
    for (const [fg, bg] of [
        [color.textOnPrimary, palette.primary],
        [palette.primary, color.bgLayout],
        [palette.primary, palette.primarySoft],
        [color.textMuted, palette.primarySoft],
        [color.textMuted, palette.primarySubtle],
    ] as const) {
        expect(contrast(fg, bg), `${fg} trên ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
});
