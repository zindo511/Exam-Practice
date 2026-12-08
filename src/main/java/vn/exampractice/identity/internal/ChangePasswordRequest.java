package vn.exampractice.identity.internal;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Body của {@code PUT /api/users/me/password}; mật khẩu mới cùng luật như khi đăng ký. */
record ChangePasswordRequest(
        @NotBlank(message = "Không được để trống")
        String currentPassword,

        @NotBlank(message = "Không được để trống")
        @Size(min = 8, max = 72, message = "Phải dài từ 8 đến 72 ký tự")
        String newPassword) {
}
