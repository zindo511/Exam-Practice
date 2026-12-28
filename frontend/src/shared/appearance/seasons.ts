import { color, darkColor } from '../../tokens';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/** Lựa chọn của người dùng: tự theo tháng, cố định một mùa, hoặc tắt (màu gốc). */
export type SeasonChoice = 'auto' | 'off' | Season;

export const SEASON_LABELS: Record<SeasonChoice, string> = {
    auto: 'Tự động',
    spring: 'Xuân',
    summer: 'Hạ',
    autumn: 'Thu',
    winter: 'Đông',
    off: 'Tắt',
};

export const SEASON_CHOICES = Object.keys(SEASON_LABELS) as SeasonChoice[];

/** Các màu đổi theo mùa. Màu đúng, sai, cảnh báo và nền giữ nguyên để ý nghĩa không đổi. */
export type PrimaryPalette = Record<
    'primary' | 'primaryHover' | 'primarySoft' | 'primarySubtle' | 'primaryBorder' | 'focusRing',
    string
>;

export const SEASON_PALETTES: Record<Season, PrimaryPalette> = {
    /* Tím hồng hoa đào */
    spring: {
        primary: '#8a3a78',
        primaryHover: '#6c2b5e',
        primarySoft: '#f7ebf4',
        primarySubtle: '#fbf5fa',
        primaryBorder: '#dfc0d7',
        focusRing: '#c08fb4',
    },
    /* Xanh biển */
    summer: {
        primary: '#0b5f8a',
        primaryHover: '#084a6c',
        primarySoft: '#e5f1f8',
        primarySubtle: '#f2f8fc',
        primaryBorder: '#b0d2e5',
        focusRing: '#74aecd',
    },
    /* Nâu gỗ, không ngả đỏ để khỏi nhầm với màu lỗi */
    autumn: {
        primary: '#6b4a2f',
        primaryHover: '#523823',
        primarySoft: '#f4ede6',
        primarySubtle: '#faf6f2',
        primaryBorder: '#d9c8b8',
        focusRing: '#b39a82',
    },
    /* Xanh chàm */
    winter: {
        primary: '#3b4a86',
        primaryHover: '#2d3969',
        primarySoft: '#eaedf7',
        primarySubtle: '#f5f6fb',
        primaryBorder: '#c3cae3',
        focusRing: '#8f9bc9',
    },
};

/** Màu theo mùa ở chế độ tối: cùng sắc độ, sáng hơn để đọc được trên nền tối. */
export const DARK_SEASON_PALETTES: Record<Season, PrimaryPalette> = {
    spring: {
        primary: '#dd9acb',
        primaryHover: '#e9b6dc',
        primarySoft: '#3a2435',
        primarySubtle: '#2a2128',
        primaryBorder: '#66405c',
        focusRing: '#b073a0',
    },
    summer: {
        primary: '#74b9e0',
        primaryHover: '#97cbea',
        primarySoft: '#173344',
        primarySubtle: '#1a2831',
        primaryBorder: '#2c5a76',
        focusRing: '#4f93ba',
    },
    autumn: {
        primary: '#d3a77f',
        primaryHover: '#e1bf9f',
        primarySoft: '#382b20',
        primarySubtle: '#29241f',
        primaryBorder: '#624b37',
        focusRing: '#a9825d',
    },
    winter: {
        primary: '#a3b2ea',
        primaryHover: '#bdc8f1',
        primarySoft: '#262d48',
        primarySubtle: '#202534',
        primaryBorder: '#434f7c',
        focusRing: '#7c8bc4',
    },
};

/** Mùa theo tháng dương lịch: xuân 2–4, hạ 5–7, thu 8–10, đông 11–1. */
export function seasonOf(date: Date): Season {
    const month = date.getMonth() + 1;
    if (month >= 2 && month <= 4) {
        return 'spring';
    }
    if (month >= 5 && month <= 7) {
        return 'summer';
    }
    return month >= 8 && month <= 10 ? 'autumn' : 'winter';
}

/** Mùa đang hiện; `null` khi người dùng tắt. */
export function resolveSeason(choice: SeasonChoice, date: Date): Season | null {
    if (choice === 'off') {
        return null;
    }
    return choice === 'auto' ? seasonOf(date) : choice;
}

export function paletteOf(season: Season | null, dark: boolean): PrimaryPalette {
    const base: PrimaryPalette = dark ? darkColor : color;
    if (season === null) {
        const { primary, primaryHover, primarySoft, primarySubtle, primaryBorder, focusRing } = base;
        return { primary, primaryHover, primarySoft, primarySubtle, primaryBorder, focusRing };
    }
    return (dark ? DARK_SEASON_PALETTES : SEASON_PALETTES)[season];
}

const STORAGE_KEY = 'exam-practice:season';

/** Đọc lựa chọn đã lưu trên trình duyệt này; chưa có, giá trị lạ hoặc trình duyệt chặn lưu thì là tự động. */
export function loadSeasonChoice(): SeasonChoice {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        return SEASON_CHOICES.find((choice) => choice === saved) ?? 'auto';
    } catch {
        return 'auto';
    }
}

export function saveSeasonChoice(choice: SeasonChoice): void {
    try {
        localStorage.setItem(STORAGE_KEY, choice);
    } catch {
        // Trình duyệt chặn lưu thì lựa chọn chỉ có tác dụng tới khi tải lại trang.
    }
}
