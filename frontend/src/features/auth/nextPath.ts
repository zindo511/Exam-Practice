/**
 * Trang cần quay lại sau khi đăng nhập hoặc đăng ký, đọc từ `?next=`. Chỉ nhận đường dẫn trong ứng dụng
 * (bắt đầu bằng một dấu `/`): `//site-khac` hay `https://...` bị bỏ, để link mời không chuyển người dùng sang trang
 * web khác.
 */
export function safeNext(value: string | null): string | null {
    if (value === null || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
        return null;
    }
    return value;
}

/** Gắn `?next=` vào `path`; `next` rỗng thì giữ nguyên `path`. */
export function withNext(path: string, next: string | null): string {
    return next === null ? path : `${path}?next=${encodeURIComponent(next)}`;
}
