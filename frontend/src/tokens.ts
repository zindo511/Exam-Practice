/**
 * Token giao diện: nguồn duy nhất cho màu, chữ, khoảng cách, bo góc. `theme.ts` (Ant Design) đọc từ đây; biến CSS
 * trong `global.css` phải khớp với `cssVars` (có test kiểm tra). Đổi giá trị thì đổi ở đây và ở `global.css`.
 *
 * Phong cách SaaS tối giản sắc nét: nền trung tính lạnh (slate), tím chàm (indigo) làm màu chủ đạo cho thao tác
 * chính, đỏ cho lỗi và thao tác nguy hiểm, cam cho cảnh báo, xanh lá cho đúng hoặc thành công.
 */
export const color = {
    primary: '#4f46e5',
    primaryHover: '#4338ca',
    primarySoft: '#eef2ff',
    primarySubtle: '#f5f7ff',
    primaryBorder: '#c7d2fe',
    focusRing: '#a5b4fc',

    text: '#0f172a',
    textSecondary: '#475569',
    textMuted: '#57657a',
    textOnPrimary: '#ffffff',

    bgLayout: '#f8fafc',
    surface: '#ffffff',
    surfaceSubtle: '#f8fafc',
    surfaceMuted: '#f1f5f9',
    border: '#e2e8f0',
    borderStrong: '#cbd5e1',
    borderControl: '#cbd5e1',
    divider: '#edf2f7',
    gridLine: '#e8edf5',

    danger: '#dc2626',
    dangerText: '#b91c1c',
    dangerBg: '#fef2f2',
    dangerBorder: '#fecaca',

    warning: '#b45309',
    warningAccent: '#f59e0b',
    warningText: '#92400e',
    warningBg: '#fffbeb',
    warningBgStrong: '#fef3c7',
    warningBorder: '#fde68a',

    success: '#15803d',
    successText: '#166534',
    successBg: '#f0fdf4',
    successBgStrong: '#dcfce7',
    successBorder: '#bbf7d0',
} as const;

/** Thang cỡ chữ (px). `display` dành cho số lớn như đồng hồ, điểm. */
export const fontSize = { xs: 12, sm: 14, md: 15, lg: 17, xl: 20, '2xl': 24, '3xl': 28, display: 40 } as const;

export const lineHeight = { tight: 1.25, normal: 1.55 } as const;

export const font = {
    mono: "ui-monospace, 'Cascadia Mono', Consolas, monospace",
} as const;

/** Thang khoảng cách bước 4px. */
export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48, 14: 56 } as const;

export const radius = { sm: 6, control: 8, card: 12, lg: 16, pill: 999 } as const;

export const surface = {
    glass: 'rgba(255, 255, 255, 0.88)',
} as const;

export const shadow = {
    sm: '0 1px 2px rgba(15, 23, 42, 0.04), 0 1px 1px rgba(15, 23, 42, 0.02)',
    hover: '0 10px 24px -6px rgba(15, 23, 42, 0.08), 0 2px 6px -1px rgba(15, 23, 42, 0.04)',
    overlay: '0 20px 44px -12px rgba(15, 23, 42, 0.14), 0 4px 12px -2px rgba(15, 23, 42, 0.05)',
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
    ...Object.fromEntries(Object.entries(surface).map(([k, v]) => [`--surface-${kebab(k)}`, v])),
    ...Object.fromEntries(Object.entries(shadow).map(([k, v]) => [`--shadow-${kebab(k)}`, v])),
    ...Object.fromEntries(Object.entries(transition).map(([k, v]) => [`--transition-${kebab(k)}`, v])),
};
