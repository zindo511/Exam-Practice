import { afterEach, expect, test, vi } from 'vitest';
import { color, darkColor } from '../../tokens';
import { contrast } from '../contrast';
import { colorsOf, loadSeasonChoice, resolveSeason, SEASON_COLORS, seasonOf, type Season } from './seasons';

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
    expect(colorsOf(null, false)).toEqual(color);
    expect(colorsOf(null, true)).toEqual(darkColor);
});

test('lựa chọn đã lưu không hợp lệ hoặc không đọc được thì là tự động', () => {
    vi.stubGlobal('localStorage', { getItem: () => 'autumn' });
    expect(loadSeasonChoice()).toBe('autumn');
    vi.stubGlobal('localStorage', { getItem: () => 'mùa lạ' });
    expect(loadSeasonChoice()).toBe('auto');
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('bị chặn'); } });
    expect(loadSeasonChoice()).toBe('auto');
});

const ALL = (Object.keys(SEASON_COLORS) as Season[]).flatMap((season) => [[season, false], [season, true]] as const);

test.each(ALL)('mùa %s (tối: %s) chỉ đổi màu trang trí, giữ nguyên màu nút, link và trạng thái', (season, dark) => {
    const base = dark ? darkColor : color;
    const colors = colorsOf(season, dark);
    const changed = Object.keys(colors).filter((key) => colors[key as keyof typeof colors] !== base[key as keyof typeof base]);
    expect(changed.sort()).toEqual(['seasonAccent', 'seasonBorder', 'seasonSoft']);
});

test.each([...ALL, [null, false], [null, true]] as const)('màu trang trí mùa %s (tối: %s) đạt tương phản 4.5:1', (season, dark) => {
    const c = colorsOf(season, dark);
    for (const [fg, bg] of [
        [c.textOnPrimary, c.seasonAccent],
        [c.seasonAccent, c.seasonSoft],
        [c.primary, c.seasonSoft],
        [c.textSecondary, c.seasonSoft],
    ] as const) {
        expect(contrast(fg, bg), `${fg} trên ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
});
