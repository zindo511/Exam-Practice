package vn.exampractice.identity.internal;

import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Đăng ký, đăng nhập, làm mới phiên và đăng xuất; công khai, không cần access token (README 6.2, 6.3).
 *
 * <p>Refresh token đi bằng cookie httpOnly {@link RefreshCookie#NAME}, không nằm trong body (ADR-0029).
 *
 * <p>{@code @SecurityRequirements} rỗng để Swagger UI không đòi token cho hai endpoint này.
 */
@RestController
@SecurityRequirements
@RequestMapping("/api/auth")
class AuthController {

    private final AuthService authService;
    private final RefreshCookie refreshCookie;

    AuthController(AuthService authService, RefreshCookie refreshCookie) {
        this.authService = authService;
        this.refreshCookie = refreshCookie;
    }

    /**
     * Trả 201 kèm user vừa tạo. Không có header {@code Location} (README 6.4) vì chưa có endpoint
     * nào để xem một user theo ID.
     */
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    UserResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/login")
    ResponseEntity<TokenResponse> login(@Valid @RequestBody LoginRequest request) {
        return withCookie(authService.login(request));
    }

    /** Đổi refresh token trong cookie lấy access token mới; cookie được thay bằng refresh token mới. */
    @PostMapping("/refresh")
    ResponseEntity<TokenResponse> refresh(
            @CookieValue(name = RefreshCookie.NAME, required = false) String refreshToken) {
        return withCookie(authService.refresh(refreshToken));
    }

    /** Thu hồi refresh token và xóa cookie. Không có cookie vẫn trả 204. */
    @PostMapping("/logout")
    ResponseEntity<Void> logout(@CookieValue(name = RefreshCookie.NAME, required = false) String refreshToken) {
        authService.logout(refreshToken);
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, refreshCookie.clear()).build();
    }

    private ResponseEntity<TokenResponse> withCookie(AuthService.Tokens tokens) {
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, refreshCookie.of(tokens.refreshToken()))
                .body(tokens.accessToken());
    }
}
