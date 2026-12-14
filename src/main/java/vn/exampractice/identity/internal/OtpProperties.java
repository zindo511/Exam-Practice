package vn.exampractice.identity.internal;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Cấu hình mã OTP đọc từ {@code app.otp} trong application.yaml.
 *
 * @param ttl                thời gian sống của một mã OTP, ví dụ {@code 10m}
 * @param resendCooldown     thời gian chờ tối thiểu giữa hai lần gửi mã liên tiếp, ví dụ {@code 60s}
 * @param maxFailedAttempts  số lần nhập sai tối đa trước khi mã bị vô hiệu hóa
 * @param maxRequestsPerHour số lần gửi mã tối đa trong 1 giờ cho mỗi tài khoản và mục đích
 */
@ConfigurationProperties("app.otp")
record OtpProperties(Duration ttl, Duration resendCooldown, int maxFailedAttempts, int maxRequestsPerHour) {
}
