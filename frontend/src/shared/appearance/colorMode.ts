/** Lựa chọn của người dùng: theo thiết bị, luôn sáng hoặc luôn tối. */
export type ColorMode = 'system' | 'light' | 'dark';

export const COLOR_MODE_LABELS: Record<ColorMode, string> = {
    system: 'Thiết bị',
    light: 'Sáng',
    dark: 'Tối',
};

export const COLOR_MODES = Object.keys(COLOR_MODE_LABELS) as ColorMode[];

/** `index.html` cũng đọc khóa này để tô nền tối trước khi JS tải xong; đổi tên thì đổi cả hai nơi. */
const STORAGE_KEY = 'exam-practice:color-mode';

export function isDark(mode: ColorMode, systemDark: boolean): boolean {
    return mode === 'system' ? systemDark : mode === 'dark';
}

/** Đọc lựa chọn đã lưu trên trình duyệt này; chưa có, giá trị lạ hoặc trình duyệt chặn lưu thì là theo thiết bị. */
export function loadColorMode(): ColorMode {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        return COLOR_MODES.find((mode) => mode === saved) ?? 'system';
    } catch {
        return 'system';
    }
}

export function saveColorMode(mode: ColorMode): void {
    try {
        localStorage.setItem(STORAGE_KEY, mode);
    } catch {
        // Trình duyệt chặn lưu thì lựa chọn chỉ có tác dụng tới khi tải lại trang.
    }
}

/** Thiết bị đang để chế độ tối hay không; dùng với `useSyncExternalStore`. */
export const systemDark = {
    get: () => window.matchMedia('(prefers-color-scheme: dark)').matches,
    subscribe: (onChange: () => void) => {
        const query = window.matchMedia('(prefers-color-scheme: dark)');
        query.addEventListener('change', onChange);
        return () => query.removeEventListener('change', onChange);
    },
};
