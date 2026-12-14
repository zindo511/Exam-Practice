package vn.exampractice.identity.internal;

/**
 * Mục đích sử dụng của mã OTP gửi qua email (cột {@code identity_otp.purpose}).
 */
enum OtpPurpose {
    /** Xác thực chủ sở hữu email trước khi gắn hoặc đổi email cho tài khoản. */
    LINK_EMAIL,
    /** Xác thực yêu cầu đặt lại mật khẩu khi quên mật khẩu. */
    RESET_PASSWORD
}
