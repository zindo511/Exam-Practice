package vn.exampractice.identity.internal;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Body của {@code PUT /api/admin/users/{id}/password}; cùng luật mật khẩu như khi đăng ký. */
record ResetPasswordRequest(
        @NotBlank(message = "Không được để trống")
        @Size(min = 8, max = 72, message = "Phải dài từ 8 đến 72 ký tự")
        String password) {
}
