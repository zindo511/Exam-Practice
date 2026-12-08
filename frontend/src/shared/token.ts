const KEY = 'exam-practice.token';

/**
 * Access token (JWT, sống 15 phút) nằm ở sessionStorage: đóng tab là mất, hợp với máy dùng chung ở trường
 * (ADR-0020). Refresh token nằm trong cookie httpOnly, JavaScript không đọc được (ADR-0029).
 */
export function getToken(): string | null {
    return sessionStorage.getItem(KEY);
}

export function saveToken(token: string): void {
    sessionStorage.setItem(KEY, token);
}

export function clearToken(): void {
    sessionStorage.removeItem(KEY);
}

/**
 * ID người dùng (claim `sub`) trong JWT, `null` khi token không đọc được. Chỉ dùng để biết hai token có cùng một
 * người không; chữ ký do server kiểm tra.
 */
export function subjectOf(token: string): string | null {
    try {
        const payload = (token.split('.')[1] ?? '').replace(/-/g, '+').replace(/_/g, '/');
        const subject: unknown = (JSON.parse(atob(payload)) as { sub?: unknown }).sub;
        return typeof subject === 'string' ? subject : null;
    } catch {
        return null;
    }
}
