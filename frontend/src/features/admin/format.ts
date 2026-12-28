import type { AccountStatus, Role } from '../auth/api';

export const ROLE_LABEL: Record<Role, string> = {
    STUDENT: 'Học sinh',
    TEACHER: 'Giáo viên',
    ADMIN: 'Quản trị viên',
};

export const ACCOUNT_STATUS_LABEL: Record<AccountStatus, string> = {
    ACTIVE: 'Đang dùng',
    PENDING: 'Chờ duyệt',
    LOCKED: 'Đã khóa',
};

export const ACCOUNT_STATUS_COLOR: Record<AccountStatus, string> = {
    ACTIVE: 'success',
    PENDING: 'warning',
    LOCKED: 'error',
};
