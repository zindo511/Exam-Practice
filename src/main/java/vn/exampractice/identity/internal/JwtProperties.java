package vn.exampractice.identity.internal;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Cấu hình token JWT đọc từ {@code app.jwt} trong application.yaml (giá trị thật lấy từ biến môi trường,
 * xem .env.example).
 *
 * @param secret         khóa ký token, tối thiểu 32 byte (256 bit); thiếu hoặc quá ngắn thì ứng
 *                       dụng không khởi động
 * @param accessTokenTtl thời gian sống của access token, ví dụ {@code 15m} (ADR-0029)
 * @param resetTokenTtl  thời gian sống của token đặt lại mật khẩu sau khi xác thực OTP, mặc định {@code 5m}
 */
@ConfigurationProperties("app.jwt")
record JwtProperties(String secret, Duration accessTokenTtl, Duration resetTokenTtl) {

    static final Duration DEFAULT_RESET_TOKEN_TTL = Duration.ofMinutes(5);

    JwtProperties {
        if (resetTokenTtl == null) {
            resetTokenTtl = DEFAULT_RESET_TOKEN_TTL;
        }
    }
}
