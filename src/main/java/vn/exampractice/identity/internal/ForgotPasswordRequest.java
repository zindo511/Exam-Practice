package vn.exampractice.identity.internal;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Body của {@code POST /api/auth/forgot-password}: yêu cầu gửi mã OTP đặt lại mật khẩu. */
record ForgotPasswordRequest(
        @NotBlank(message = "Không được để trống")
        @Email(message = "Email không đúng định dạng")
        @Size(max = UserAccount.EMAIL_MAX_LENGTH, message = "Tối đa 255 ký tự")
        String email) {

    ForgotPasswordRequest {
        email = email == null ? null : email.trim();
    }
}
