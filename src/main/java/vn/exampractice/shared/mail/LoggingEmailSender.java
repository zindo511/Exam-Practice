package vn.exampractice.shared.mail;

import java.util.Objects;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Bản cài đặt khi {@code app.mail.enabled=false}: không kết nối SMTP mà ghi nội dung email ra log server,
 * thuận tiện cho môi trường phát triển cục bộ và kiểm thử.
 */
class LoggingEmailSender implements EmailSender {

    private static final Logger log = LoggerFactory.getLogger(LoggingEmailSender.class);

    @Override
    public void send(EmailMessage message) {
        Objects.requireNonNull(message, "message");
        log.info("[MAIL-LOG] To: {} | Subject: {}\n{}", message.to(), message.subject(), message.body());
    }
}
