/**
 * Token giao diện: nguồn duy nhất cho màu, chữ, khoảng cách, bo góc. `theme.ts` (Ant Design) đọc từ đây; biến CSS
 * trong `global.css` phải khớp với `cssVars` (có test kiểm tra). Đổi giá trị thì đổi ở đây và ở `global.css`.
 *
 * Phong cách công cụ làm việc: nền xám trung tính, mặt phẳng (không gradient, không hiệu ứng kính), viền mảnh thay
 * cho bóng đổ. Xanh dương đậm làm màu chủ đạo cho thao tác chính, đỏ cho lỗi và thao tác nguy hiểm, cam cho cảnh
 * báo, xanh lá cho đúng hoặc thành công.
 */
export const color = {
    primary: '#1f56b0',
    primaryHover: '#184694',
    primarySoft: '#eaf0f9',
    primarySubtle: '#f4f7fb',
    primaryBorder: '#c2d2ea',
    focusRing: '#8eaedb',

    text: '#1b1f24',
    textSecondary: '#4a515b',
    textMuted: '#5b626c',
    textOnPrimary: '#ffffff',

    bgLayout: '#f5f6f8',
    surface: '#ffffff',
    surfaceSubtle: '#f8f9fa',
    surfaceMuted: '#eff1f4',
    border: '#e0e3e8',
    borderStrong: '#c8cdd4',
    borderControl: '#c8cdd4',
    divider: '#eaecef',

    danger: '#c0262d',
    dangerText: '#a01e24',
    dangerBg: '#fcf2f2',
    dangerBorder: '#f0c8ca',

    warning: '#a15c00',
    warningAccent: '#e0961a',
    warningText: '#7d4709',
    warningBg: '#fcf7ec',
    warningBgStrong: '#f8ebcc',
    warningBorder: '#ecd59c',

    success: '#1b7a3d',
    successText: '#165f30',
    successBg: '#f0f7f2',
    successBgStrong: '#d9eedf',
    successBorder: '#bcdcc6',
} as const;

/** Thang cỡ chữ (px). `display` dành cho số lớn như đồng hồ, điểm. */
export const fontSize = { xs: 12, sm: 14, md: 15, lg: 17, xl: 20, '2xl': 24, '3xl': 28, display: 40 } as const;

export const lineHeight = { tight: 1.25, normal: 1.55 } as const;

export const font = {
    mono: "ui-monospace, 'Cascadia Mono', Consolas, monospace",
} as const;

/** Thang khoảng cách bước 4px. */
export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48, 14: 56 } as const;

export const radius = { sm: 4, control: 6, card: 8, lg: 10, pill: 999 } as const;

export const shadow = {
    sm: '0 1px 2px rgba(20, 26, 34, 0.04)',
    hover: '0 2px 6px rgba(20, 26, 34, 0.08)',
    overlay: '0 8px 24px rgba(20, 26, 34, 0.12), 0 1px 4px rgba(20, 26, 34, 0.06)',
} as const;

export const transition = {
    fast: '150ms cubic-bezier(0.2, 0, 0, 1)',
} as const;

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
    ...Object.fromEntries(Object.entries(lineHeight).map(([k, v]) => [`--line-height-${kebab(k)}`, `${v}`])),
    ...Object.fromEntries(Object.entries(font).map(([k, v]) => [`--font-${kebab(k)}`, v])),
    ...Object.fromEntries(Object.entries(space).map(([k, v]) => [`--space-${k}`, `${v}px`])),
    ...Object.fromEntries(Object.entries(radius).map(([k, v]) => [`--radius-${kebab(k)}`, `${v}px`])),
    ...Object.fromEntries(Object.entries(shadow).map(([k, v]) => [`--shadow-${kebab(k)}`, v])),
    ...Object.fromEntries(Object.entries(transition).map(([k, v]) => [`--transition-${kebab(k)}`, v])),
};
