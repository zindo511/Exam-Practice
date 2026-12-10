package vn.exampractice.identity.internal;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Body của {@code PUT /api/users/me}: cập nhật thông tin hồ sơ của người đang đăng nhập. */
record UpdateProfileRequest(
        @NotBlank(message = "Không được để trống")
        @Size(max = UserAccount.FULL_NAME_MAX_LENGTH, message = "Tối đa 100 ký tự")
        String fullName) {
}
