package vn.exampractice.identity.internal;

import java.time.Duration;

import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

/**
 * Cookie chứa refresh token (ADR-0029): {@code HttpOnly} để JavaScript không đọc được, {@code SameSite=Strict}
 * để trang của site khác không gửi kèm được, và chỉ gửi tới {@code /api/auth}.
 */
@Component
class RefreshCookie {

    static final String NAME = "refresh_token";
    static final String PATH = "/api/auth";

    private final RefreshTokenProperties properties;

    RefreshCookie(RefreshTokenProperties properties) {
        this.properties = properties;
    }

    /** Giá trị header {@code Set-Cookie} đặt refresh token, sống bằng thời hạn của token. */
    String of(String refreshToken) {
        return build(refreshToken, properties.ttl());
    }

    /** Giá trị header {@code Set-Cookie} xóa cookie. */
    String clear() {
        return build("", Duration.ZERO);
    }

    private String build(String value, Duration maxAge) {
        return ResponseCookie.from(NAME, value)
                .httpOnly(true)
                .secure(properties.cookieSecure())
                .sameSite("Strict")
                .path(PATH)
                .maxAge(maxAge)
                .build()
                .toString();
    }
}
