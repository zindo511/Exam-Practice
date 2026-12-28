import { http } from '../../shared/http';
import type { PageResponse } from '../../shared/page';
import type { AccountStatus, CurrentUser, Role } from '../auth/api';
import type { ExamDetail } from '../exams/api';
import type { SessionStatus } from '../sessions/api';

/** API quản trị (ADR-0030): chỉ ADMIN gọi được; đề thi và kỳ thi chỉ đọc. */

export const PAGE_SIZE = 20;

export type AdminUser = CurrentUser;

export type UserStats = { students: number; teachers: number; admins: number; pending: number; locked: number };

export type AdminExam = {
    id: number;
    title: string;
    durationMinutes: number | null;
    questionCount: number;
    teacherId: number;
    /** Rỗng nếu tài khoản giáo viên không còn. */
    teacherName: string | null;
    createdAt: string;
    updatedAt: string;
};

export type ExamDesignStats = { exams: number; questions: number };

export type AdminSession = {
    id: number;
    examId: number;
    title: string;
    accessCode: string;
    status: SessionStatus;
    proctored: boolean;
    teacherId: number;
    teacherName: string | null;
    startAt: string;
    endAt: string;
    durationMinutes: number | null;
    openedAt: string | null;
    closedAt: string | null;
    createdAt: string;
    participantCount: number;
    finishedCount: number;
};

export type SessionStats = { scheduled: number; open: number; closed: number; cancelled: number };

function pageParams(page: number, filters: Record<string, string | number | null | undefined>): URLSearchParams {
    const params = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
    for (const [key, value] of Object.entries(filters)) {
        if (value !== null && value !== undefined && value !== '') {
            params.set(key, String(value));
        }
    }
    return params;
}

/** Mới tạo trước nếu không truyền `sort`. `keyword` tìm theo tên đăng nhập hoặc họ tên. */
export function listUsers(
    page: number,
    filters: { role: Role | null; status: AccountStatus | null; keyword: string; sort?: string },
): Promise<PageResponse<AdminUser>> {
    return http.get(`/api/admin/users?${pageParams(page, filters)}`);
}

export function getUserStats(): Promise<UserStats> {
    return http.get('/api/admin/users/stats');
}

/** Đổi trạng thái tài khoản; sai trạng thái báo `INVALID_ACCOUNT_STATE`, chính mình báo `CANNOT_MODIFY_SELF`. */
export function changeUserStatus(id: number, action: 'approve' | 'reject' | 'lock' | 'unlock'): Promise<AdminUser> {
    return http.post(`/api/admin/users/${id}/${action}`);
}

/** Đặt mật khẩu mới; mọi phiên đăng nhập của người đó bị thu hồi. */
export function resetUserPassword(id: number, password: string): Promise<void> {
    return http.put(`/api/admin/users/${id}/password`, { password });
}

/** Đề chưa xóa của mọi giáo viên, mới tạo trước. `keyword` tìm theo tên đề. */
export function listAllExams(
    page: number,
    filters: { teacherId: number | null; keyword: string },
): Promise<PageResponse<AdminExam>> {
    return http.get(`/api/admin/exams?${pageParams(page, filters)}`);
}

export function getExamDesignStats(): Promise<ExamDesignStats> {
    return http.get('/api/admin/exams/stats');
}

export function getAnyExam(id: number): Promise<ExamDetail> {
    return http.get(`/api/admin/exams/${id}`);
}

/** Kỳ thi của mọi giáo viên, giờ bắt đầu muộn nhất trước nếu không truyền `sort` (kiểu Spring, ví dụ `startAt,asc`). `keyword` tìm theo tên hoặc mã tham gia. */
export function listAllSessions(
    page: number,
    filters: { teacherId: number | null; status: SessionStatus | null; keyword: string; sort?: string },
): Promise<PageResponse<AdminSession>> {
    return http.get(`/api/admin/sessions?${pageParams(page, filters)}`);
}

export function getSessionStats(): Promise<SessionStats> {
    return http.get('/api/admin/sessions/stats');
}
