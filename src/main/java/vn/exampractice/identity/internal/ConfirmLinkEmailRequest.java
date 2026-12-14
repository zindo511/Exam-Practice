package vn.exampractice.identity.internal;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Body của {@code POST /api/users/me/email/confirm}: xác nhận mã OTP 6 chữ số để gắn email vào tài khoản. */
record ConfirmLinkEmailRequest(
        @NotBlank(message = "Không được để trống")
        @Email(message = "Email không đúng định dạng")
        @Size(max = UserAccount.EMAIL_MAX_LENGTH, message = "Tối đa 255 ký tự")
        String email,

        @NotBlank(message = "Không được để trống")
        @Pattern(regexp = "^\\d{6}$", message = "Mã xác thực phải gồm 6 chữ số")
        String code) {

    ConfirmLinkEmailRequest {
        email = email == null ? null : email.trim();
        code = code == null ? null : code.trim();
    }
}
