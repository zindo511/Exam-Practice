import { ApiError } from '../../shared/http';
import type { AttemptStatus } from '../sessions/api';

/** Nhãn theo cách học sinh hiểu; khác nhãn của giáo viên ("Tự nộp", "Bị khóa"). */
export const ATTEMPT_LABEL: Record<AttemptStatus, string> = {
    IN_PROGRESS: 'Đang làm bài',
    SUBMITTED: 'Đã nộp bài',
    EXPIRED: 'Hết giờ, bài đã được tự nộp',
    LOCKED: 'Bài bị giáo viên khóa',
};

/** Kỳ thi giao cho lớp mà học sinh chưa ở trong lớp: cần chỉ chỗ nhập mã lớp. */
export function needsClass(error: Error): boolean {
    return error instanceof ApiError && error.code === 'NOT_CLASS_MEMBER';
}

/** Lỗi khi tham gia bằng mã hoặc bằng link, theo cách học sinh hiểu; ngắn để vừa hai dòng dưới ô nhập mã. */
export function joinErrorText(error: Error): string {
    if (error instanceof ApiError && error.code === 'INVALID_ACCESS_CODE') {
        return 'Mã không đúng, hoặc kỳ thi đã khóa hay kết thúc. Hãy hỏi lại giáo viên.';
    }
    if (needsClass(error)) {
        return 'Kỳ thi này dành cho lớp bạn chưa vào hoặc đang chờ duyệt.';
    }
    // Thông báo chặn của backend có kèm thời gian chờ, nên dùng nguyên văn.
    return error.message;
}
