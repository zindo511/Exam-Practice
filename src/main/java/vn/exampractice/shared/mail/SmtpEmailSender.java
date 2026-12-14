package vn.exampractice.shared.mail;

import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import java.util.Objects;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;

/**
 * Gửi email thật qua SMTP bằng {@link JavaMailSender}.
 *
 * <p>Kiểm tra cấu hình bắt buộc ({@code MAIL_HOST}, {@code MAIL_FROM}) ngay lúc khởi động để dừng sớm nếu
 * bật {@code app.mail.enabled=true} mà thiếu thông tin kết nối.
 */
class SmtpEmailSender implements EmailSender {

    private final JavaMailSender javaMailSender;
    private final String from;
    private final String fromName;

    SmtpEmailSender(JavaMailSender javaMailSender, MailProperties properties, String host) {
        this.javaMailSender = Objects.requireNonNull(javaMailSender, "javaMailSender");
        Objects.requireNonNull(properties, "properties");
        if (host == null || host.isBlank()) {
            throw new IllegalStateException(
                    "app.mail.enabled=true nhưng chưa cấu hình spring.mail.host (biến MAIL_HOST)");
        }
        if (properties.from().isBlank()) {
            throw new IllegalStateException(
                    "app.mail.enabled=true nhưng chưa cấu hình app.mail.from (biến MAIL_FROM)");
        }
        this.from = properties.from();
        this.fromName = properties.fromName();
    }

    @Override
    public void send(EmailMessage message) {
        Objects.requireNonNull(message, "message");
        try {
            MimeMessage mimeMessage = javaMailSender.createMimeMessage();
            boolean hasHtml = message.htmlBody() != null;
            MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, hasHtml, StandardCharsets.UTF_8.name());
            helper.setFrom(from, fromName);
            helper.setTo(message.to());
            helper.setSubject(message.subject());
            if (hasHtml) {
                helper.setText(message.body(), message.htmlBody());
            } else {
                helper.setText(message.body(), false);
            }
            javaMailSender.send(mimeMessage);
        } catch (MailException | MessagingException | UnsupportedEncodingException e) {
            throw new EmailDeliveryException("Không gửi được email tới " + message.to(), e);
        }
    }
}
