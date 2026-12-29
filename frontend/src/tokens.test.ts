import { theme as antdTheme } from 'antd';
import { expect, test } from 'vitest';
import globalCss from './global.css?raw';
import { contrast } from './shared/contrast';
import { createTheme } from './theme';
import { color, cssVars, darkColor, shadow, type Colors } from './tokens';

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
    const theme = createTheme();
    expect(theme.token?.colorPrimary).toBe(color.primary);
    expect(theme.token?.colorTextPlaceholder).toBe(color.textMuted);
    expect(theme.token?.boxShadowSecondary).toBe(shadow.overlay);
});

const textPairs = (c: Colors): [string, string, string][] => [
    ['text', c.text, c.surface],
    ['text-secondary', c.textSecondary, c.surface],
    ['text-secondary trên nền layout', c.textSecondary, c.bgLayout],
    ['text-muted', c.textMuted, c.surface],
    ['text-muted trên nền layout', c.textMuted, c.bgLayout],
    ['text-muted trên surface-muted', c.textMuted, c.surfaceMuted],
    ['text-muted trên primary-soft', c.textMuted, c.primarySoft],
    ['text-muted trên primary-subtle', c.textMuted, c.primarySubtle],
    ['primary', c.primary, c.surface],
    ['chữ trắng trên primary', c.textOnPrimary, c.primary],
    ['danger', c.danger, c.surface],
    ['chữ trắng trên danger', c.textOnPrimary, c.danger],
    ['danger-text trên danger-bg', c.dangerText, c.dangerBg],
    ['warning-text trên warning-bg', c.warningText, c.warningBg],
    ['warning-text trên warning-bg-strong', c.warningText, c.warningBgStrong],
    ['chữ trắng trên warning', c.textOnPrimary, c.warning],
    ['flag', c.flag, c.surface],
    ['flag trên flag-bg', c.flag, c.flagBg],
    ['danger-text trên surface', c.dangerText, c.surface],
    ['success-text trên success-bg', c.successText, c.successBg],
    ['chữ trắng trên success', c.textOnPrimary, c.success],
];

test.each(textPairs(color))('cặp màu chữ %s đạt tương phản 4.5:1', (_, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
});

test.each(textPairs(darkColor))('chế độ tối: cặp màu chữ %s đạt tương phản 4.5:1', (_, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
});

test('Ant Design ở chế độ tối dùng đúng màu trong tokens.ts, không phải màu tự pha lại', () => {
    const token = antdTheme.getDesignToken(createTheme(true));
    expect(token.colorPrimary).toBe(darkColor.primary);
    expect(token.colorError).toBe(darkColor.danger);
    expect(token.colorBgContainer).toBe(darkColor.surface);
    expect(token.colorTextLightSolid).toBe(darkColor.textOnPrimary);
});

test('màn cảm ứng: nút và ô nhập cao ít nhất 44px, nút nhỏ 40px', () => {
    const token = antdTheme.getDesignToken(createTheme(false, true));
    expect(token.controlHeight).toBeGreaterThanOrEqual(44);
    expect(token.controlHeightSM).toBeGreaterThanOrEqual(40);
});
