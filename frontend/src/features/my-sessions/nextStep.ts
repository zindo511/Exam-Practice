import { hasAttemptsLeft, UNLIMITED_ATTEMPTS } from '../sessions/format';
import type { MySession } from './api';

/** Việc học sinh làm tiếp với một kỳ thi; `to` rỗng là không có nút. */
export type NextStep = { label: string; to: string | null; primary: boolean; note: string | null };

/**
 * Nút hiện ở danh sách "Kỳ thi của tôi". Bắt đầu làm bài luôn đi qua phòng chờ để học sinh đọc luật thi
 * trước khi đồng hồ chạy, nên kỳ thi chưa mở hay đang mở đều là "Vào phòng chờ": danh sách không tự cập nhật
 * theo giờ, tên nút vẫn đúng nơi sẽ tới khi thẻ hiện trạng thái cũ. Đang mở thì nút nổi bật hơn.
 */
export function nextStep(session: MySession, now: Date = new Date()): NextStep {
    const room = `/student/sessions/${session.id}`;
    if (session.attemptId !== null) {
        const attempt = `/student/attempts/${session.attemptId}`;
        if (session.attemptStatus === 'IN_PROGRESS') {
            return { label: 'Tiếp tục làm bài', to: attempt, primary: true, note: null };
        }
        // Làm lại cũng đi qua phòng chờ, như lần đầu.
        return canRetake(session, now)
            ? { label: retakeLabel(session), to: room, primary: true, note: null }
            : { label: 'Xem bài làm', to: attempt, primary: false, note: null };
    }
    switch (session.status) {
        case 'SCHEDULED':
            return { label: 'Vào phòng chờ', to: room, primary: false, note: null };
        case 'OPEN':
            return { label: 'Vào phòng chờ', to: room, primary: true, note: 'Kỳ thi đang mở.' };
        case 'CLOSED':
            return { label: '', to: null, primary: false, note: 'Bạn không làm bài trong kỳ thi này.' };
        case 'CANCELLED':
            return { label: '', to: null, primary: false, note: 'Giáo viên đã hủy kỳ thi.' };
    }
}

/**
 * Được làm thêm một lần nữa không (ADR-0026): kỳ thi còn mở, chưa tới giờ đóng, lần mới nhất đã kết thúc và còn
 * lượt. Chỉ để hiện nút; backend kiểm tra lại khi bấm.
 */
export function canRetake(
    session: Pick<MySession, 'status' | 'endAt' | 'attemptStatus' | 'maxAttempts' | 'attemptCount'>,
    now: Date = new Date(),
): boolean {
    return session.status === 'OPEN'
        && now.getTime() < new Date(session.endAt).getTime()
        && session.attemptStatus !== null
        && session.attemptStatus !== 'IN_PROGRESS'
        && hasAttemptsLeft(session.maxAttempts, session.attemptCount);
}

/** "Làm lại (còn 2 lần)", hoặc "Làm lại" khi không giới hạn. */
export function retakeLabel(session: Pick<MySession, 'maxAttempts' | 'attemptCount'>): string {
    return session.maxAttempts === UNLIMITED_ATTEMPTS
        ? 'Làm lại'
        : `Làm lại (còn ${session.maxAttempts - session.attemptCount} lần)`;
}

/** Giá trị `?tab=` của tab "Lịch sử điểm" trong "Kỳ thi của tôi". */
export const HISTORY_TAB = 'history';

/** Tab "Lớp của tôi" trong "Kỳ thi của tôi". */
export const CLASSES_TAB = 'classes';

export const CLASSES_PATH = `/student?tab=${CLASSES_TAB}`;

/**
 * Đường dẫn về "Kỳ thi của tôi", mở đúng tab chứa kỳ thi này. Khớp luật chia tab ở backend
 * (`MySessionScope`): đã làm xong bài, hoặc kỳ thi đã đóng hay bị hủy thì ở tab lịch sử.
 */
export function listPath(session: Pick<MySession, 'status' | 'attemptStatus'>): string {
    const past = session.status === 'CLOSED'
        || session.status === 'CANCELLED'
        || (session.attemptStatus !== null && session.attemptStatus !== 'IN_PROGRESS');
    return past ? `/student?tab=${HISTORY_TAB}` : '/student';
}

/** Trang của bảng lịch sử từ `?page=` (đếm từ 1 trên URL), trả về số trang đếm từ 0. Sai hoặc thiếu thì trang đầu. */
export function pageFromParam(value: string | null): number {
    const page = Number(value);
    return Number.isInteger(page) && page >= 1 ? page - 1 : 0;
}

/** `state` gửi kèm link từ bảng lịch sử tới bài làm: trang lịch sử đang xem, để nút quay lại về đúng trang. */
export type BackState = { back: string };

/**
 * Đường dẫn quay lại từ màn kết quả: trang lịch sử học sinh vừa rời, nếu đi từ bảng lịch sử; không thì trang đầu
 * của tab lịch sử. Chỉ nhận đường dẫn trong "Kỳ thi của tôi" hoặc trang một lớp, phòng `state` lạ.
 */
export function backToHistory(state: unknown): string {
    if (typeof state === 'object' && state !== null && 'back' in state
        && typeof state.back === 'string'
        && (state.back.startsWith('/student?') || state.back.startsWith('/student/classrooms/'))) {
        return state.back;
    }
    return `/student?tab=${HISTORY_TAB}`;
}
