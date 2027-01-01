import { theme as antdTheme } from 'antd';
import { expect, test } from 'vitest';
import { colorsOf, SEASON_COLORS, type Season } from './shared/appearance/seasons';
import { contrast } from './shared/contrast';
import { createTheme } from './theme';
import { colorVars, shadow } from './tokens';

/**
 * Tương phản chữ và nền (WCAG AA, 4.5:1) ở mọi mùa, cả sáng lẫn tối. Cặp màu được đọc thẳng từ các file CSS nên thêm
 * rule mới là tự được kiểm tra. Không bắt được: màu nền và màu chữ nằm ở hai rule khác nhau (trừ các nền chung bên
 * dưới), chữ bị làm mờ bằng `opacity`.
 */
const MIN = 4.5;

const files = import.meta.glob<string>('./**/*.css', { query: '?raw', import: 'default', eager: true });

type Rule = { where: string; color: string; background: string | undefined };

/** Các rule có đặt màu chữ, kèm nền nếu cùng rule. Biến riêng của file (`--correct-text`) được thay bằng biến gốc. */
function colorRules(file: string, source: string): Rule[] {
    const css = source.replace(/\/\*[\s\S]*?\*\//g, '');
    const local = new Map([...css.matchAll(/(--[\w-]+):\s*(var\(--color-[\w-]+\));/g)].map((m) => [m[1]!, m[2]!]));
    const resolve = (value: string | undefined) =>
        value?.replace(/var\((--[\w-]+)\)/g, (whole, name: string) => local.get(name) ?? whole).replace('!important', '').trim();
    return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selector, body]) => {
        const color = resolve(/(?:^|[;\s])color:\s*([^;]+)/.exec(body!)?.[1]);
        const background = resolve(/(?:^|[;\s])background(?:-color)?:\s*([^;]+)/.exec(body!)?.[1]);
        return color === undefined || /^(inherit|currentcolor)$/i.test(color)
            ? []
            : [{ where: `${file} ${selector!.trim().replace(/\s+/g, ' ')}`, color, background }];
    });
}

const rules = Object.entries(files)
    .filter(([file]) => file !== './global.css')
    .flatMap(([file, source]) => colorRules(file, source));

/** Tên các biến màu trong một giá trị CSS; gradient thì có nhiều. */
const varsIn = (value: string) => [...value.matchAll(/var\((--color-[\w-]+)\)/g)].map((m) => m[1]!);

/** Nền mà chữ ở bất kỳ đâu cũng có thể nằm trên, vì nền thường do khung bên ngoài đặt. */
const COMMON_BACKGROUNDS = [
    '--color-surface', '--color-bg-layout', '--color-surface-subtle', '--color-surface-muted',
    '--color-primary-soft', '--color-primary-subtle',
];

const MODES = [false, true].flatMap((dark) =>
    [null, ...(Object.keys(SEASON_COLORS) as Season[])].map((season) => [dark ? 'tối' : 'sáng', season ?? 'tắt mùa', season, dark] as const));

test('đọc được màu trong các file CSS', () => {
    expect(rules.length).toBeGreaterThan(200);
    expect(rules.filter((rule) => varsIn(rule.color).length !== 1).map((rule) => `${rule.where}: ${rule.color}`)).toEqual([]);
});

test.each(MODES)('CSS: mọi cặp chữ và nền đạt 4.5:1 (%s, %s)', (_, __, season, dark) => {
    const vars = colorVars(colorsOf(season, dark), shadow);
    const failures = rules.flatMap(({ where, color, background }) => {
        const text = varsIn(color)[0]!;
        const own = varsIn(background ?? '');
        // Chữ trên nền màu đặc chỉ dùng cùng nền đó; các màu chữ khác không có nền riêng thì xét mọi nền chung.
        const backgrounds = own.length > 0 ? own : text === '--color-text-on-primary' ? ['--color-primary'] : COMMON_BACKGROUNDS;
        return backgrounds
            .map((name) => ({ name, ratio: contrast(vars[text]!, vars[name]!) }))
            .filter(({ ratio }) => !(ratio >= MIN))
            .map(({ name, ratio }) => `${where}: ${text} trên ${name} = ${ratio.toFixed(2)}`);
    });
    expect(failures).toEqual([]);
});

/** Cặp Ant Design dùng cho nút, link, thông báo, gồm cả lúc rê chuột và nhấn (màu do Ant Design tự pha). */
const ANTD_PAIRS = [
    ...['colorPrimary', 'colorPrimaryHover', 'colorPrimaryActive', 'colorError', 'colorErrorHover', 'colorErrorActive',
        'colorSuccess', 'colorWarning'].map((bg) => ['colorTextLightSolid', bg]),
    ...['colorPrimary', 'colorPrimaryHover', 'colorPrimaryActive', 'colorLink', 'colorLinkHover', 'colorLinkActive', 'colorError',
        'colorErrorHover', 'colorErrorActive', 'colorText', 'colorTextSecondary', 'colorTextTertiary', 'colorTextDescription',
        'colorTextPlaceholder'].map((text) => [text, 'colorBgContainer']),
    ['colorErrorText', 'colorErrorBg'],
    ['colorSuccessText', 'colorSuccessBg'],
    ['colorWarningText', 'colorWarningBg'],
    ['colorInfoText', 'colorInfoBg'],
] as [string, string][];

test.each([['sáng', false], ['tối', true]] as const)('Ant Design: chữ và nền đạt 4.5:1 (%s)', (_, dark) => {
    const token = antdTheme.getDesignToken(createTheme(dark)) as unknown as Record<string, string>;
    const failures = ANTD_PAIRS
        .map(([text, bg]) => ({ pair: `${text} ${token[text]} trên ${bg} ${token[bg]}`, ratio: contrast(token[text]!, token[bg]!) }))
        .filter(({ ratio }) => !(ratio >= MIN))
        .map(({ pair, ratio }) => `${pair} = ${ratio.toFixed(2)}`);
    expect(failures).toEqual([]);
});
