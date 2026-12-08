/**
 * Access token (JWT, sống 15 phút) chỉ nằm trong bộ nhớ của trang, không lưu vào storage nào, để script lạ không
 * đọc lại được từ storage. Tải lại trang hay mở tab mới thì token mất; giao diện lấy token mới bằng refresh token
 * trong cookie httpOnly (ADR-0029).
 */
let accessToken: string | null = null;

export function getToken(): string | null {
    return accessToken;
}

export function saveToken(token: string): void {
    accessToken = token;
}

export function clearToken(): void {
    accessToken = null;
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
