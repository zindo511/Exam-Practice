import { http } from '../../shared/http';

export type Role = 'STUDENT' | 'TEACHER' | 'ADMIN';

/** Trạng thái tài khoản (docs/state-machines.md mục 4): giáo viên đăng ký là `PENDING`, chờ admin duyệt. */
export type AccountStatus = 'ACTIVE' | 'PENDING' | 'LOCKED';

export type CurrentUser = {
    id: number;
    username: string;
    fullName: string;
    role: Role;
    status: AccountStatus;
    createdAt: string;
};

type TokenResponse = { accessToken: string; tokenType: string; expiresIn: number };

export type RegisterForm = {
    /** ADMIN không đăng ký được (ADR-0030). */
    role: Exclude<Role, 'ADMIN'>;
    fullName: string;
    username: string;
    password: string;
};

/** Tạo tài khoản; không đăng nhập luôn, phải gọi `login` sau. Giáo viên thì chờ duyệt, chưa đăng nhập được. */
export function register(form: RegisterForm): Promise<CurrentUser> {
    return http.post('/api/auth/register', form);
}

export function login(username: string, password: string): Promise<TokenResponse> {
    return http.post('/api/auth/login', { username, password });
}

/** Thu hồi refresh token trong cookie và xóa cookie (ADR-0029). */
export function logout(): Promise<void> {
    return http.post('/api/auth/logout');
}

/** Người đang đăng nhập; token không chứa tên nên phải hỏi riêng. */
export function getCurrentUser(): Promise<CurrentUser> {
    return http.get('/api/users/me');
}

/** Cập nhật họ tên hiển thị của người đang đăng nhập. */
export function updateProfile(fullName: string): Promise<CurrentUser> {
    return http.put('/api/users/me', { fullName });
}

/**
 * Tự đổi mật khẩu. Sai mật khẩu hiện tại báo `WRONG_PASSWORD`. Các thiết bị khác bị đăng xuất; máy chủ đặt cookie
 * refresh token mới nên phiên này vẫn dùng tiếp.
 */
export function changePassword(currentPassword: string, newPassword: string): Promise<void> {
    return http.put('/api/users/me/password', { currentPassword, newPassword });
}
