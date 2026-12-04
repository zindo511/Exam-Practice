import { ApiError } from '../../shared/http';
import type { AttemptStatus } from '../sessions/api';

/** Nhãn theo cách học sinh hiểu; khác nhãn của giáo viên ("Tự nộp", "Bị khóa"). */
export const ATTEMPT_LABEL: Record<AttemptStatus, string> = {
    IN_PROGRESS: 'Đang làm bài',
    SUBMITTED: 'Đã nộp bài',
    EXPIRED: 'Hết giờ, bài đã được tự nộp',
    LOCKED: 'Bài bị giáo viên khóa',
};

/** Lỗi khi tham gia bằng mã hoặc bằng link, theo cách học sinh hiểu. */
export function joinErrorText(error: Error): string {
    if (error instanceof ApiError && error.code === 'INVALID_ACCESS_CODE') {
        return 'Mã không đúng, hoặc kỳ thi đã khóa tham gia hay đã kết thúc. Kiểm tra lại mã với giáo viên.';
    }
    // Thông báo chặn của backend có kèm thời gian chờ, nên dùng nguyên văn.
    return error.message;
}
