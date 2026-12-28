import type { ThemeConfig } from 'antd';
import type { PrimaryPalette } from './shared/season/seasons';
import { color, fontSize, radius, shadow } from './tokens';

/**
 * Theme Ant Design lấy từ token chung (tokens.ts), để component của Ant Design và CSS module cùng một bảng màu. Màu
 * chủ đạo truyền vào riêng vì đổi theo mùa (shared/season).
 */
export function createTheme(palette: PrimaryPalette): ThemeConfig {
    return {
        token: {
            colorPrimary: palette.primary,
            colorLink: palette.primary,
            colorLinkHover: palette.primaryHover,
            colorInfo: palette.primary,
            colorInfoBg: palette.primarySoft,
            colorInfoBorder: palette.primaryBorder,
            colorSuccess: color.success,
            colorSuccessBg: color.successBg,
            colorSuccessBorder: color.successBorder,
            colorError: color.danger,
            colorErrorBg: color.dangerBg,
            colorErrorBorder: color.dangerBorder,
            colorWarning: color.warning,
            colorWarningBg: color.warningBg,
            colorWarningBorder: color.warningBorder,
            colorText: color.text,
            colorTextSecondary: color.textSecondary,
            colorTextDescription: color.textSecondary,
            colorTextPlaceholder: color.textMuted,
            colorBgLayout: color.bgLayout,
            colorBorder: color.borderControl,
            colorBorderSecondary: color.border,
            colorSplit: color.divider,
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
            controlHeight: 38,
            controlHeightLG: 44,
            controlHeightSM: 30,
            boxShadowSecondary: shadow.overlay,
        },
        components: {
            Layout: { headerBg: color.surface, siderBg: color.surface },
            Menu: {
                itemSelectedBg: palette.primarySoft,
                itemSelectedColor: palette.primary,
                itemHoverBg: color.surfaceMuted,
                itemHoverColor: color.text,
                itemBorderRadius: radius.control,
                itemHeight: 38,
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
                hoverBorderColor: color.borderStrong,
            },
            Select: {
                optionSelectedBg: palette.primarySoft,
                optionActiveBg: color.surfaceMuted,
            },
            Modal: {
                titleFontSize: fontSize.lg,
                borderRadiusLG: radius.lg,
            },
            Segmented: {
                trackBg: color.surfaceMuted,
                itemSelectedBg: color.surface,
                itemSelectedColor: color.text,
                itemHoverColor: color.text,
                itemColor: color.textSecondary,
                trackPadding: 3,
                borderRadius: radius.control,
                borderRadiusSM: radius.sm,
            },
            Table: {
                headerBg: color.surfaceSubtle,
                headerColor: color.textSecondary,
                headerSplitColor: 'transparent',
                rowHoverBg: palette.primarySubtle,
                borderColor: color.divider,
                cellPaddingBlock: 12,
                cellPaddingInline: 16,
                headerBorderRadius: 0,
            },
            Tabs: {
                titleFontSize: fontSize.sm,
                inkBarColor: palette.primary,
                itemSelectedColor: palette.primary,
                itemHoverColor: color.text,
                itemColor: color.textSecondary,
            },
            Tag: {
                defaultBg: color.surfaceMuted,
                borderRadiusSM: radius.sm,
            },
            Pagination: {
                itemActiveBg: palette.primarySoft,
            },
        },
    };
}
