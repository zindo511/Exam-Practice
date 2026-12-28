import { theme as antdTheme, type ThemeConfig } from 'antd';
import type { PrimaryPalette } from './shared/appearance/seasons';
import { color, darkColor, darkShadow, fontSize, radius, shadow, type Colors } from './tokens';

type MappingAlgorithm = typeof antdTheme.darkAlgorithm;

/**
 * Theme Ant Design lấy từ token chung (tokens.ts), để component của Ant Design và CSS module cùng một bảng màu. Màu
 * chủ đạo truyền vào riêng vì đổi theo mùa (shared/appearance). `touch`: màn cảm ứng, nút và ô nhập cao đủ 44px cho ngón tay.
 */
export function createTheme(palette: PrimaryPalette, dark = false, touch = false): ThemeConfig {
    const c: Colors = dark ? darkColor : color;
    return {
        algorithm: dark ? [antdTheme.darkAlgorithm, exactDarkColors(palette)] : antdTheme.defaultAlgorithm,
        token: {
            colorPrimary: palette.primary,
            colorLink: palette.primary,
            colorLinkHover: palette.primaryHover,
            colorInfo: palette.primary,
            colorInfoBg: palette.primarySoft,
            colorInfoBorder: palette.primaryBorder,
            colorSuccess: c.success,
            colorSuccessBg: c.successBg,
            colorSuccessBorder: c.successBorder,
            colorError: c.danger,
            colorErrorBg: c.dangerBg,
            colorErrorBorder: c.dangerBorder,
            colorWarning: c.warning,
            colorWarningBg: c.warningBg,
            colorWarningBorder: c.warningBorder,
            colorText: c.text,
            colorTextLightSolid: c.textOnPrimary,
            colorTextSecondary: c.textSecondary,
            colorTextDescription: c.textSecondary,
            colorTextPlaceholder: c.textMuted,
            colorBgLayout: c.bgLayout,
            colorBorder: c.borderControl,
            colorBorderSecondary: c.border,
            colorSplit: c.divider,
            fontFamily: "'Be Vietnam Pro', system-ui, -apple-system, sans-serif",
            fontSize: fontSize.sm,
            fontSizeSM: fontSize.xs,
            fontSizeLG: fontSize.md,
            fontSizeHeading1: fontSize['3xl'],
            fontSizeHeading2: fontSize['2xl'],
            fontSizeHeading3: fontSize.xl,
            fontSizeHeading4: fontSize.lg,
            borderRadius: radius.control,
            borderRadiusSM: radius.sm,
            borderRadiusLG: radius.card,
            controlHeight: touch ? 44 : 38,
            controlHeightLG: touch ? 48 : 44,
            controlHeightSM: touch ? 40 : 30,
            boxShadowSecondary: (dark ? darkShadow : shadow).overlay,
        },
        components: {
            ...(dark ? DARK_COMPONENTS : {}),
            Layout: { headerBg: c.surface, siderBg: c.surface },
            Menu: {
                itemSelectedBg: palette.primarySoft,
                itemSelectedColor: palette.primary,
                itemHoverBg: c.surfaceMuted,
                itemHoverColor: c.text,
                itemBorderRadius: radius.control,
                itemHeight: touch ? 44 : 38,
                iconMarginInlineEnd: 10,
            },
            Button: {
                // Nút phẳng: không bóng màu, không ánh sáng trong.
                primaryShadow: 'none',
                defaultShadow: 'none',
                dangerShadow: 'none',
                fontWeight: 500,
                paddingInline: 16,
                paddingInlineLG: 18,
            },
            Card: { headerFontSize: fontSize.md },
            Input: {
                activeShadow: `0 0 0 2px ${palette.primarySoft}`,
                hoverBorderColor: c.borderStrong,
            },
            Select: {
                optionSelectedBg: palette.primarySoft,
                optionActiveBg: c.surfaceMuted,
            },
            Modal: {
                titleFontSize: fontSize.lg,
                borderRadiusLG: radius.lg,
            },
            Segmented: {
                trackBg: c.surfaceMuted,
                itemSelectedBg: c.surface,
                itemSelectedColor: c.text,
                itemHoverColor: c.text,
                itemColor: c.textSecondary,
                trackPadding: 3,
                borderRadius: radius.control,
                borderRadiusSM: radius.sm,
            },
            Table: {
                headerBg: c.surfaceSubtle,
                headerColor: c.textSecondary,
                headerSplitColor: 'transparent',
                rowHoverBg: palette.primarySubtle,
                borderColor: c.divider,
                cellPaddingBlock: 12,
                cellPaddingInline: 16,
                headerBorderRadius: 0,
            },
            Tabs: {
                titleFontSize: fontSize.sm,
                inkBarColor: palette.primary,
                itemSelectedColor: palette.primary,
                itemHoverColor: c.text,
                itemColor: c.textSecondary,
            },
            Tag: {
                defaultBg: c.surfaceMuted,
                borderRadiusSM: radius.sm,
            },
            Pagination: {
                itemActiveBg: palette.primarySoft,
            },
        },
    };
}

/**
 * Thuật toán tối của Ant Design tự pha lại các màu gốc và dùng nền đen trung tính; ghi đè để khớp đúng `darkColor`, vì CSS
 * module dùng thẳng các màu đó.
 */
function exactDarkColors(palette: PrimaryPalette): MappingAlgorithm {
    return (_, map) => ({
        ...map!,
        colorPrimary: palette.primary,
        colorPrimaryHover: palette.primaryHover,
        colorPrimaryActive: palette.focusRing,
        colorPrimaryBg: palette.primarySoft,
        colorPrimaryBorder: palette.primaryBorder,
        colorLink: palette.primary,
        colorInfo: palette.primary,
        colorSuccess: darkColor.success,
        colorWarning: darkColor.warning,
        colorError: darkColor.danger,
        colorErrorHover: darkColor.dangerText,
        colorBgContainer: darkColor.surface,
        colorBgElevated: darkColor.surface,
    });
}

/** Chữ trên nền màu là màu tối, trừ những chỗ Ant Design luôn đặt trên nền xám đậm. */
const DARK_COMPONENTS: ThemeConfig['components'] = {
    Tooltip: { colorTextLightSolid: '#ffffff' },
    Image: { colorTextLightSolid: '#ffffff' },
    Checkbox: { colorWhite: darkColor.textOnPrimary },
    Radio: { colorWhite: darkColor.textOnPrimary },
};
