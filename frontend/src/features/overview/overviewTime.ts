import { formatSpan } from '../sessions/sessionTiming';

/** Còn chừng này phút thì kỳ thi được đánh dấu "Sắp hết giờ". */
export const CLOSING_SOON_MINUTES = 10;

const MINUTES_PER_DAY = 1440;

function minutesUntil(iso: string, now: Date): number {
    return Math.ceil((new Date(iso).getTime() - now.getTime()) / 60_000);
}

/** Từ một ngày trở lên thì bỏ phần phút, vì lúc đó không ai cần chính xác tới phút. */
function shortSpan(minutes: number): string {
    return formatSpan(minutes >= MINUTES_PER_DAY ? minutes - (minutes % 60) : minutes);
}

export type TimeLeft = { text: string; closingSoon: boolean };

/** Thời gian còn lại của kỳ thi, làm tròn lên phút; quá giờ mà hệ thống chưa kịp đóng thì "Đang đóng". */
export function timeLeft(endAt: string, now: Date): TimeLeft {
    const minutes = minutesUntil(endAt, now);
    return {
        text: minutes <= 0 ? 'Đang đóng' : shortSpan(minutes),
        closingSoon: minutes <= CLOSING_SOON_MINUTES,
    };
}

/** "Mở sau 40 phút" cho kỳ thi mở trong vòng 24 giờ; xa hơn thì `null`, vì ngày thi đã đủ rõ. */
export function opensIn(startAt: string, now: Date): string | null {
    const minutes = minutesUntil(startAt, now);
    if (minutes >= MINUTES_PER_DAY) {
        return null;
    }
    return minutes <= 0 ? 'Đang mở' : `Mở sau ${formatSpan(minutes)}`;
}
