package vn.exampractice.identity.internal;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Body của {@code POST /api/users/me/email/request-code}: gửi mã OTP tới email muốn liên kết hoặc thay thế. */
record RequestLinkEmailRequest(
        @NotBlank(message = "Không được để trống")
        @Email(message = "Email không đúng định dạng")
        @Size(max = UserAccount.EMAIL_MAX_LENGTH, message = "Tối đa 255 ký tự")
        String email,

        @NotBlank(message = "Không được để trống")
        String currentPassword) {

    RequestLinkEmailRequest {
        email = email == null ? null : email.trim();
    }
}
