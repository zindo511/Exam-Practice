/**
 * Che bớt phần tên của email để hiển thị "đã gửi mã tới ..." mà không lộ trọn địa chỉ khi có người nhìn màn hình.
 * Giữ 1–2 ký tự đầu và tên miền: `nguyenvana@gmail.com` → `ng********@gmail.com`.
 */
export function maskEmail(email: string): string {
    const trimmed = email.trim();
    const at = trimmed.lastIndexOf('@');
    if (at <= 0 || at === trimmed.length - 1) {
        return trimmed;
    }
    const local = trimmed.slice(0, at);
    const domain = trimmed.slice(at);
    const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
    return `${visible}${'*'.repeat(Math.max(local.length - visible.length, 1))}${domain}`;
}
