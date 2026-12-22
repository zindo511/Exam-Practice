package vn.exampractice.notification.internal;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Cấu hình email thông báo đọc từ {@code app.notification.email} trong application.yaml.
 *
 * @param dailyLimit số email thông báo gửi tối đa mỗi ngày (giờ Việt Nam); phần hạn mức SMTP còn lại để cho mã OTP
 */
@ConfigurationProperties("app.notification.email")
record NotificationEmailProperties(int dailyLimit) {
}
