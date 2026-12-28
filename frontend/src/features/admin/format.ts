import type { StatusTone } from '../../shared/StatusTag';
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

export const ACCOUNT_STATUS_TONE: Record<AccountStatus, StatusTone> = {
    ACTIVE: 'success',
    PENDING: 'warning',
    LOCKED: 'danger',
};
