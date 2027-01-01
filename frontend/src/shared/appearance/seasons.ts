import { color, darkColor, type Colors } from '../../tokens';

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

/**
 * Các màu đổi theo mùa, chỉ để trang trí. Màu chính của nút và link không đổi, để người dùng luôn nhận ra nút chính và
 * không nhầm với màu trạng thái (nâu gỗ mùa thu gần với vàng đất cảnh báo).
 */
export type SeasonColors = Pick<Colors, 'seasonAccent' | 'seasonSoft' | 'seasonBorder'>;

export const SEASON_COLORS: Record<Season, SeasonColors> = {
    /* Tím hồng hoa đào */
    spring: { seasonAccent: '#8a3a78', seasonSoft: '#f7ebf4', seasonBorder: '#dfc0d7' },
    /* Xanh biển */
    summer: { seasonAccent: '#0b5f8a', seasonSoft: '#e5f1f8', seasonBorder: '#b0d2e5' },
    /* Nâu gỗ */
    autumn: { seasonAccent: '#6b4a2f', seasonSoft: '#f4ede6', seasonBorder: '#d9c8b8' },
    /* Xanh chàm */
    winter: { seasonAccent: '#3b4a86', seasonSoft: '#eaedf7', seasonBorder: '#c3cae3' },
};

/** Màu theo mùa ở chế độ tối: cùng sắc độ, sáng hơn để đọc được trên nền tối. */
export const DARK_SEASON_COLORS: Record<Season, SeasonColors> = {
    spring: { seasonAccent: '#dd9acb', seasonSoft: '#3a2435', seasonBorder: '#66405c' },
    summer: { seasonAccent: '#74b9e0', seasonSoft: '#173344', seasonBorder: '#2c5a76' },
    autumn: { seasonAccent: '#d3a77f', seasonSoft: '#382b20', seasonBorder: '#624b37' },
    winter: { seasonAccent: '#a3b2ea', seasonSoft: '#262d48', seasonBorder: '#434f7c' },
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

/** Bảng màu đầy đủ đang dùng; tắt mùa thì là màu gốc. */
export function colorsOf(season: Season | null, dark: boolean): Colors {
    const base = dark ? darkColor : color;
    return season === null ? base : { ...base, ...(dark ? DARK_SEASON_COLORS : SEASON_COLORS)[season] };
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
