/**
 * Token giao diện: nguồn duy nhất cho màu, chữ, khoảng cách, bo góc. `theme.ts` (Ant Design) đọc từ đây; biến CSS
 * trong `global.css` phải khớp với `cssVars` (có test kiểm tra). Đổi giá trị thì đổi ở đây và ở `global.css`.
 *
 * Phong cách giấy học thuật & xanh mực: nền giấy kem ấm, mặt phẳng (không gradient, không hiệu ứng kính), viền mảnh
 * thay cho bóng đổ. Xanh mực đậm làm màu chủ đạo cho thao tác chính, đỏ mực cho lỗi và thao tác nguy hiểm, vàng đất
 * cho cảnh báo, xanh lá rừng cho đúng hoặc thành công.
 */
export const color = {
    primary: '#0e5a64',
    primaryHover: '#0a464e',
    primarySoft: '#e6f2f3',
    primarySubtle: '#f2f7f7',
    primaryBorder: '#b3d5d9',
    focusRing: '#79b4bc',

    text: '#1a2226',
    textSecondary: '#465259',
    textMuted: '#58646b',
    textOnPrimary: '#ffffff',

    bgLayout: '#f8f6f1',
    surface: '#ffffff',
    surfaceSubtle: '#f4f1ea',
    surfaceMuted: '#ece8df',
    border: '#e5e0d5',
    borderStrong: '#cfc8b8',
    borderControl: '#cfc8b8',
    divider: '#ece7dc',

    danger: '#b92b27',
    dangerText: '#96201c',
    dangerBg: '#fcf0ef',
    dangerBorder: '#eec5c3',

    warning: '#9a5800',
    warningAccent: '#d98a12',
    warningText: '#7a4500',
    warningBg: '#fbf4e6',
    warningBgStrong: '#f5e4c2',
    warningBorder: '#e8cd93',

    success: '#1b6d3f',
    successText: '#155632',
    successBg: '#edf6f0',
    successBgStrong: '#d7ebde',
    successBorder: '#b7dac4',

    /** Ô đã tô trong logo. */
    brandAccent: '#f2b84b',

    /** Màu bìa của lớp học, chia theo ID lớp; chỉ để nhận ra lớp, không mang nghĩa trạng thái. */
    cover0: '#0e5a64',
    cover1: '#3b4a86',
    cover2: '#4b6530',
    cover3: '#74405f',
    cover4: '#8f4a2c',
} as const;

/** Thang cỡ chữ (px). `display` dành cho số lớn như đồng hồ, điểm. */
export const fontSize = { xs: 12, sm: 14, md: 15, lg: 17, xl: 20, '2xl': 24, '3xl': 28, display: 40 } as const;

export const lineHeight = { tight: 1.25, normal: 1.55 } as const;

export const font = {
    mono: "ui-monospace, 'Cascadia Mono', Consolas, monospace",
    serif: "'Source Serif 4', Georgia, serif",
} as const;

/** Thang khoảng cách bước 4px. */
export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48, 14: 56 } as const;

export const radius = { sm: 4, control: 6, card: 8, lg: 10, pill: 999 } as const;

export const shadow = {
    sm: '0 1px 2px rgba(26, 34, 38, 0.04)',
    hover: '0 2px 6px rgba(26, 34, 38, 0.08)',
    overlay: '0 8px 24px rgba(26, 34, 38, 0.12), 0 1px 4px rgba(26, 34, 38, 0.06)',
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
