import type { AttemptStatus, ResultVisibility, SessionStatus } from './api';

export const SESSION_STATUS_LABEL: Record<SessionStatus, string> = {
    SCHEDULED: 'Đã lên lịch',
    OPEN: 'Đang thi',
    CLOSED: 'Đã kết thúc',
    CANCELLED: 'Đã hủy',
};

export const ATTEMPT_STATUS_LABEL: Record<AttemptStatus, string> = {
    IN_PROGRESS: 'Đang làm',
    SUBMITTED: 'Tự nộp',
    EXPIRED: 'Hết giờ',
    LOCKED: 'Bị khóa',
};

export const VISIBILITY_OPTIONS: { value: ResultVisibility; label: string }[] = [
    { value: 'HIDDEN', label: 'Không thấy điểm' },
    { value: 'SCORE', label: 'Thấy điểm ngay khi nộp bài' },
    { value: 'SCORE_AND_ANSWERS', label: 'Thấy điểm, và đáp án sau khi kỳ thi kết thúc' },
];

export const PROCTORED_OPTIONS: { value: boolean; label: string }[] = [
    { value: true, label: 'Có giám sát: làm bài toàn màn hình, rời trang bị ghi lại' },
    { value: false, label: 'Không giám sát' },
];

/** Giá trị `maxAttempts` nghĩa là không giới hạn số lần làm bài (ADR-0026). */
export const UNLIMITED_ATTEMPTS = 0;

/** "1 lần", "3 lần" hoặc "Không giới hạn". */
export function formatMaxAttempts(maxAttempts: number): string {
    return maxAttempts === UNLIMITED_ATTEMPTS ? 'Không giới hạn' : `${maxAttempts} lần`;
}

/** Còn được bắt đầu thêm lần nữa không, khi đã làm `used` lần. */
export function hasAttemptsLeft(maxAttempts: number, used: number): boolean {
    return maxAttempts === UNLIMITED_ATTEMPTS || used < maxAttempts;
}

/** Tóm tắt chế độ đảo đề cho khối thông tin kỳ thi. */
export function formatShuffle(shuffleQuestions: boolean, shuffleOptions: boolean): string {
    if (shuffleQuestions && shuffleOptions) {
        return 'Đảo câu hỏi và đáp án (TN)';
    }
    if (shuffleQuestions) {
        return 'Đảo câu hỏi';
    }
    if (shuffleOptions) {
        return 'Đảo đáp án (TN)';
    }
    return 'Không đảo';
}

const DATE_TIME = new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
});

/** Giờ địa phương, ví dụ "14:30 26/11/2026". */
export function formatDateTime(iso: string): string {
    return DATE_TIME.format(new Date(iso));
}

const DATE = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
const TIME = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' });

/** Chỉ giờ phút, ví dụ "14:30"; dùng khi ngày đã rõ. */
export function formatTime(iso: string): string {
    return TIME.format(new Date(iso));
}

/**
 * Khoảng giờ của kỳ thi trên hai dòng ngắn. Cùng ngày: ["30/11/2026", "16:00 – 17:00"]; khác ngày:
 * ["16:00 30/11/2026", "đến 17:00 30/12/2026"].
 */
export function formatTimeRange(startIso: string, endIso: string): [string, string] {
    const start = new Date(startIso);
    const end = new Date(endIso);
    if (DATE.format(start) === DATE.format(end)) {
        return [DATE.format(start), `${TIME.format(start)} – ${TIME.format(end)}`];
    }
    return [formatDateTime(startIso), `đến ${formatDateTime(endIso)}`];
}

const WEEKDAY = new Intl.DateTimeFormat('vi-VN', { weekday: 'long' });

/**
 * Khoảng giờ trên một dòng cho học sinh: "Hôm nay, 22:00 – 23:00", "Ngày mai, …", hoặc "Thứ Hai, 28/12/2026, …".
 * Khác ngày thì ghi đủ hai mốc.
 */
export function formatRelativeRange(startIso: string, endIso: string, now: Date = new Date()): string {
    const start = new Date(startIso);
    const [first, second] = formatTimeRange(startIso, endIso);
    if (DATE.format(start) !== DATE.format(new Date(endIso))) {
        return `${first} ${second}`;
    }
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    if (first === DATE.format(now)) {
        return `Hôm nay, ${second}`;
    }
    return first === DATE.format(tomorrow) ? `Ngày mai, ${second}` : `${WEEKDAY.format(start)}, ${first}, ${second}`;
}

/** Điểm theo kiểu Việt Nam, bỏ số 0 thừa: 8.5 → "8,5". */
export function formatScore(score: number): string {
    return score.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Giờ địa phương theo dạng ô `DateTimeInput` cần: "2026-11-26T14:30". */
export function toLocalInput(date: Date): string {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Ô `DateTimeInput` không có múi giờ, nên đọc theo giờ máy rồi gửi lên dạng UTC. Rỗng hoặc sai thì `null`. */
export function fromLocalInput(value: string): string | null {
    if (value === '') {
        return null;
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Giờ mở gợi ý: mốc 15 phút kế tiếp, cách hiện tại ít nhất 5 phút để kịp gửi mã cho học sinh. */
export function suggestedStart(now: Date): Date {
    const start = new Date(now.getTime() + 5 * 60_000);
    start.setSeconds(0, 0);
    const minutes = start.getMinutes();
    if (minutes % 15 !== 0) {
        start.setMinutes(minutes + 15 - (minutes % 15));
    }
    return start;
}

/** Học sinh được giao mà không có trong kỳ thi: đang mở là "Chưa vào", đóng rồi mới gọi là vắng (ADR-0037). */
export function notJoinedLabel(closed: boolean): string {
    return closed ? 'Vắng' : 'Chưa vào';
}
