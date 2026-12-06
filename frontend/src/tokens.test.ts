import { expect, test } from 'vitest';
import globalCss from './global.css?raw';
import { theme } from './theme';
import { color, cssVars, shadow } from './tokens';

/** Đọc các biến trong `:root` của global.css. */
function rootVars(css: string): Map<string, string> {
    const root = /:root\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    const vars = new Map<string, string>();
    for (const match of root.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
        vars.set(match[1]!, match[2]!.trim().toLowerCase());
    }
    return vars;
}

test('biến CSS trong global.css khớp với tokens.ts', () => {
    const vars = rootVars(globalCss);
    for (const [name, value] of Object.entries(cssVars)) {
        expect(vars.get(name), name).toBe(value.toLowerCase());
    }
    expect(vars.size).toBe(Object.keys(cssVars).length);
});

test('theme Ant Design đồng bộ các token chính từ tokens.ts', () => {
    expect(theme.token?.colorPrimary).toBe(color.primary);
    expect(theme.token?.colorTextPlaceholder).toBe(color.textMuted);
    expect(theme.token?.boxShadowSecondary).toBe(shadow.overlay);
});

/** Độ tương phản WCAG giữa hai màu hex. */
function contrast(a: string, b: string): number {
    const luminance = (hex: string) => {
        const [r, g, bl] = [1, 3, 5].map((i) => {
            const c = parseInt(hex.slice(i, i + 2), 16) / 255;
            return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
    };
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
}

test.each([
    ['text', color.text, color.surface],
    ['text-secondary', color.textSecondary, color.surface],
    ['text-secondary trên nền layout', color.textSecondary, color.bgLayout],
    ['text-muted', color.textMuted, color.surface],
    ['text-muted trên nền layout', color.textMuted, color.bgLayout],
    ['text-muted trên surface-muted', color.textMuted, color.surfaceMuted],
    ['text-muted trên primary-soft', color.textMuted, color.primarySoft],
    ['text-muted trên primary-subtle', color.textMuted, color.primarySubtle],
    ['primary', color.primary, color.surface],
    ['chữ trắng trên primary', color.textOnPrimary, color.primary],
    ['danger', color.danger, color.surface],
    ['chữ trắng trên danger', color.textOnPrimary, color.danger],
    ['danger-text trên danger-bg', color.dangerText, color.dangerBg],
    ['warning-text trên warning-bg', color.warningText, color.warningBg],
    ['warning-text trên warning-bg-strong', color.warningText, color.warningBgStrong],
    ['chữ trắng trên warning', color.textOnPrimary, color.warning],
    ['success-text trên success-bg', color.successText, color.successBg],
    ['chữ trắng trên success', color.textOnPrimary, color.success],
])('cặp màu chữ %s đạt tương phản 4.5:1', (_, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
});
