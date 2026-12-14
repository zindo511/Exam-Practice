package vn.exampractice.shared.mail;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Cấu hình gửi email đọc từ {@code app.mail} trong application.yaml.
 *
 * @param enabled  {@code true} để gửi qua SMTP thật; {@code false} chỉ ghi ra log
 * @param from     địa chỉ người gửi (bắt buộc khi {@code enabled = true})
 * @param fromName tên hiển thị của người gửi; mặc định {@code "Exam-Practice"}
 */
@ConfigurationProperties("app.mail")
record MailProperties(boolean enabled, String from, String fromName) {

    static final String DEFAULT_FROM_NAME = "Exam-Practice";

    MailProperties {
        from = from == null ? "" : from.trim();
        fromName = (fromName == null || fromName.isBlank()) ? DEFAULT_FROM_NAME : fromName.trim();
    }
}
