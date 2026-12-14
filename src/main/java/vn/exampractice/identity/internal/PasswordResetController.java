package vn.exampractice.identity.internal;

import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Luồng quên mật khẩu công khai 3 bước dưới {@code /api/auth/**}, không cần access token:
 * yêu cầu OTP → xác nhận OTP nhận {@code resetToken} ngắn hạn → đặt lại mật khẩu mới.
 */
@RestController
@SecurityRequirements
@RequestMapping("/api/auth")
class PasswordResetController {

    private final PasswordResetService passwordResetService;

    PasswordResetController(PasswordResetService passwordResetService) {
        this.passwordResetService = passwordResetService;
    }

    /** Bước 1: yêu cầu gửi mã OTP tới email đã liên kết. Luôn trả 204 với email hợp lệ để chống dò tài khoản. */
    @PostMapping("/forgot-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        passwordResetService.requestOtp(request.email());
    }

    /** Bước 2: xác thực mã OTP 6 chữ số; đúng thì tiêu thụ mã và cấp {@code resetToken} sống ngắn (5 phút). */
    @PostMapping("/verify-reset-otp")
    ResetTokenResponse verifyResetOtp(@Valid @RequestBody VerifyResetOtpRequest request) {
        return passwordResetService.verifyOtp(request.email(), request.code());
    }

    /** Bước 3: đổi mật khẩu mới bằng {@code resetToken} và đăng xuất mọi phiên đang hoạt động. */
    @PostMapping("/reset-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void resetPassword(@Valid @RequestBody ConfirmResetPasswordRequest request) {
        passwordResetService.resetPassword(request.resetToken(), request.newPassword());
    }
}
