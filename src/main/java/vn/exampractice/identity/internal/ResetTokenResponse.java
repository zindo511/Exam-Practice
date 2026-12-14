package vn.exampractice.identity.internal;

/**
 * Kết quả xác thực OTP quên mật khẩu: token ngắn hạn chỉ dùng cho {@code POST /api/auth/reset-password},
 * không dùng làm access token đăng nhập.
 */
record ResetTokenResponse(String resetToken, long expiresIn) {
}
