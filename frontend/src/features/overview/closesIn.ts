import { formatSpan } from '../sessions/sessionTiming';

/** "Đóng sau 1 giờ 5 phút", làm tròn lên phút; quá giờ mà hệ thống chưa kịp đóng thì "Sắp đóng". */
export function closesIn(endAt: string, now: Date): string {
    const minutes = Math.ceil((new Date(endAt).getTime() - now.getTime()) / 60_000);
    return minutes <= 0 ? 'Sắp đóng' : `Đóng sau ${formatSpan(minutes)}`;
}
