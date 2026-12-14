package vn.exampractice.identity.internal;

import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.exampractice.shared.security.AuthenticatedUser;

/**
 * Thông tin người dùng; mọi vai trò đã đăng nhập đều gọi được. Không nằm dưới {@code /api/auth/**} vì tiền tố
 * đó công khai (README 6.2).
 */
@RestController
@RequestMapping("/api/users")
class UserController {

    private final AuthService authService;
    private final EmailLinkService emailLinkService;
    private final RefreshCookie refreshCookie;

    UserController(AuthService authService, EmailLinkService emailLinkService, RefreshCookie refreshCookie) {
        this.authService = authService;
        this.emailLinkService = emailLinkService;
        this.refreshCookie = refreshCookie;
    }

    /** Người đang đăng nhập. Token chỉ có ID và vai trò nên giao diện gọi API này để lấy tên. */
    @GetMapping("/me")
    UserResponse me(@AuthenticationPrincipal AuthenticatedUser user) {
        return authService.currentUser(user.id());
    }

    /** Cập nhật họ tên hiển thị của người đang đăng nhập. */
    @PutMapping("/me")
    UserResponse updateProfile(@AuthenticationPrincipal AuthenticatedUser user,
                               @Valid @RequestBody UpdateProfileRequest request) {
        return authService.updateProfile(user.id(), request.fullName());
    }

    /**
     * Tự đổi mật khẩu. Các thiết bị khác bị đăng xuất; phiên này nhận cookie refresh token mới (ADR-0030), access
     * token đang dùng vẫn còn hạn.
     */
    @PutMapping("/me/password")
    ResponseEntity<Void> changePassword(@AuthenticationPrincipal AuthenticatedUser user,
                                        @Valid @RequestBody ChangePasswordRequest request) {
        String refreshToken = authService.changePassword(user.id(), request.currentPassword(), request.newPassword());
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, refreshCookie.of(refreshToken)).build();
    }

    /** Gửi mã OTP 6 chữ số tới email muốn liên kết hoặc thay thế; yêu cầu mật khẩu hiện tại để chống chiếm tài khoản. */
    @PostMapping("/me/email/request-code")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void requestLinkEmail(@AuthenticationPrincipal AuthenticatedUser user,
                          @Valid @RequestBody RequestLinkEmailRequest request) {
        emailLinkService.requestCode(user.id(), request.email(), request.currentPassword());
    }

    /** Xác nhận mã OTP để chính thức gắn hoặc đổi email cho người đang đăng nhập. */
    @PostMapping("/me/email/confirm")
    UserResponse confirmLinkEmail(@AuthenticationPrincipal AuthenticatedUser user,
                                  @Valid @RequestBody ConfirmLinkEmailRequest request) {
        return emailLinkService.confirm(user.id(), request.email(), request.code());
    }
}
