package vn.exampractice.identity.internal;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Cấu hình refresh token đọc từ {@code app.refresh-token} trong application.yaml (ADR-0029).
 *
 * @param ttl          thời gian sống của refresh token, tính lại mỗi lần làm mới; ví dụ {@code 24h}
 * @param cookieSecure đặt cờ {@code Secure} cho cookie; chỉ tắt khi chạy HTTP mà không phải localhost
 */
@ConfigurationProperties("app.refresh-token")
record RefreshTokenProperties(Duration ttl, boolean cookieSecure) {
}
