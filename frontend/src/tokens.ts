/**
 * Token giao diện: nguồn duy nhất cho màu, chữ, khoảng cách, bo góc. `theme.ts` (Ant Design) đọc từ đây; biến CSS
 * trong `global.css` phải khớp với `cssVars` (có test kiểm tra). Đổi giá trị thì đổi ở đây và ở `global.css`.
 *
 * Màu đặt tên theo ý nghĩa, không theo sắc: tím mực cho thao tác chính, đỏ cho lỗi và thao tác nguy hiểm (xóa,
 * nộp bài), cam cho cảnh báo, xanh lá cho đúng hoặc thành công.
 */
export const color = {
    primary: '#43359a',
    primaryHover: '#362a80',
    primarySoft: '#ecebf8',
    primarySubtle: '#f6f5fc',
    primaryBorder: '#c9c4ea',
    focusRing: '#b9b2ea',

    text: '#1c1b33',
    textSecondary: '#55566f',
    textMuted: '#6e7089',
    textOnPrimary: '#ffffff',

    bgLayout: '#f5f6fa',
    surface: '#ffffff',
    surfaceSubtle: '#fafafd',
    surfaceMuted: '#f1f1f5',
    border: '#dde0ea',
    borderStrong: '#c6cadb',
    borderControl: '#8f93ab',
    divider: '#e6e8f0',
    gridLine: '#eceaf8',

    danger: '#c0362c',
    dangerText: '#a1311f',
    dangerBg: '#fdf1ef',
    dangerBorder: '#efc3ba',

    warning: '#a84a10',
    warningAccent: '#d9730d',
    warningText: '#8a3600',
    warningBg: '#fff0df',
    warningBgStrong: '#ffe2bf',
    warningBorder: '#f0c79a',

    success: '#2f7d32',
    successText: '#2f6b2f',
    successBg: '#edf6ed',
    successBgStrong: '#dcefdc',
    successBorder: '#a9d3a9',
} as const;

/** Thang cỡ chữ (px). `display` dành cho số lớn như đồng hồ, điểm. */
export const fontSize = { xs: 12, sm: 14, md: 16, lg: 18, xl: 20, '2xl': 24, '3xl': 30, display: 44 } as const;

/** Thang khoảng cách bước 4px. */
export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48, 14: 56 } as const;

export const radius = { sm: 4, control: 8, card: 12, lg: 16, pill: 999 } as const;

/**
 * Mốc màn hình (px), khớp Ant Design: dưới `mobile` là điện thoại, dưới `tablet` là máy tính bảng (trùng `md`
 * của Sider), dưới `desktop` là laptop nhỏ (`lg`). CSS không dùng biến trong `@media` được nên viết thẳng số này.
 */
export const breakpoint = { mobile: 480, tablet: 768, desktop: 992 } as const;

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Biến CSS tương ứng, phải có y hệt trong `:root` của `global.css`. */
export const cssVars: Record<string, string> = {
    ...Object.fromEntries(Object.entries(color).map(([k, v]) => [`--color-${kebab(k)}`, v])),
    ...Object.fromEntries(Object.entries(fontSize).map(([k, v]) => [`--font-size-${k}`, `${v}px`])),
    ...Object.fromEntries(Object.entries(space).map(([k, v]) => [`--space-${k}`, `${v}px`])),
    ...Object.fromEntries(Object.entries(radius).map(([k, v]) => [`--radius-${kebab(k)}`, `${v}px`])),
};
