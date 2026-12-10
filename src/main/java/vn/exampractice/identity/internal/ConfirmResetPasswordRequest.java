package vn.exampractice.identity.internal;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Body của {@code POST /api/auth/reset-password}: đặt mật khẩu mới bằng token ngắn hạn vừa xác thực OTP. */
record ConfirmResetPasswordRequest(
        @NotBlank(message = "Không được để trống")
        String resetToken,

        @NotBlank(message = "Không được để trống")
        @Size(min = 8, max = 72, message = "Phải dài từ 8 đến 72 ký tự")
        String newPassword) {

    ConfirmResetPasswordRequest {
        resetToken = resetToken == null ? null : resetToken.trim();
    }
}
