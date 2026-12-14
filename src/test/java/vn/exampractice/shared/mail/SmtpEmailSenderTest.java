package vn.exampractice.shared.mail;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Properties;

import jakarta.mail.BodyPart;
import jakarta.mail.Message;
import jakarta.mail.Multipart;
import jakarta.mail.Session;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Unit test cho {@link SmtpEmailSender}: kiểm tra cấu hình bắt buộc, tạo MimeMessage UTF-8 và bọc lỗi gửi mail.
 */
@ExtendWith(MockitoExtension.class)
class SmtpEmailSenderTest {

    @Mock
    private JavaMailSender javaMailSender;

    @Test
    void fails_fast_when_host_or_from_is_missing() {
        MailProperties valid = new MailProperties(true, "no-reply@example.com", "Exam-Practice");
        MailProperties noFrom = new MailProperties(true, "  ", "Exam-Practice");

        assertThatThrownBy(() -> new SmtpEmailSender(javaMailSender, valid, ""))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("MAIL_HOST");
        assertThatThrownBy(() -> new SmtpEmailSender(javaMailSender, noFrom, "smtp.example.com"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("MAIL_FROM");
    }

    @Test
    void sends_utf8_plain_text_mime_message() throws Exception {
        MimeMessage mime = new MimeMessage(Session.getInstance(new Properties()));
        when(javaMailSender.createMimeMessage()).thenReturn(mime);
        MailProperties properties = new MailProperties(true, "no-reply@example.com", "Exam-Practice");
        SmtpEmailSender sender = new SmtpEmailSender(javaMailSender, properties, "smtp.example.com");

        sender.send(new EmailMessage("user@example.com", "[Exam-Practice] Mã xác thực", "Mã của bạn là 123456"));

        ArgumentCaptor<MimeMessage> captor = ArgumentCaptor.forClass(MimeMessage.class);
        verify(javaMailSender).send(captor.capture());
        MimeMessage sent = captor.getValue();
        InternetAddress from = (InternetAddress) sent.getFrom()[0];
        assertThat(from.getAddress()).isEqualTo("no-reply@example.com");
        assertThat(from.getPersonal()).isEqualTo("Exam-Practice");
        assertThat(sent.getRecipients(Message.RecipientType.TO)[0].toString()).isEqualTo("user@example.com");
        assertThat(sent.getSubject()).isEqualTo("[Exam-Practice] Mã xác thực");
        assertThat(sent.getContent()).isEqualTo("Mã của bạn là 123456");
    }

    @Test
    void sends_multipart_alternative_when_html_body_is_present() throws Exception {
        MimeMessage mime = new MimeMessage(Session.getInstance(new Properties()));
        when(javaMailSender.createMimeMessage()).thenReturn(mime);
        MailProperties properties = new MailProperties(true, "no-reply@example.com", "Exam-Practice");
        SmtpEmailSender sender = new SmtpEmailSender(javaMailSender, properties, "smtp.example.com");

        sender.send(new EmailMessage(
                "user@example.com",
                "[Exam-Practice] Mã xác thực",
                "Mã của bạn là 123456",
                "<p>Mã của bạn là <strong>123456</strong></p>"));

        ArgumentCaptor<MimeMessage> captor = ArgumentCaptor.forClass(MimeMessage.class);
        verify(javaMailSender).send(captor.capture());
        MimeMessage sent = captor.getValue();
        sent.saveChanges();

        Map<String, String> parts = collectTextParts(sent.getContent());
        assertThat(parts).containsEntry("text/plain", "Mã của bạn là 123456");
        assertThat(parts).containsEntry("text/html", "<p>Mã của bạn là <strong>123456</strong></p>");
    }

    private static Map<String, String> collectTextParts(Object content) throws Exception {
        Map<String, String> result = new LinkedHashMap<>();
        if (content instanceof Multipart multipart) {
            for (int i = 0; i < multipart.getCount(); i++) {
                BodyPart part = multipart.getBodyPart(i);
                Object partContent = part.getContent();
                if (partContent instanceof Multipart) {
                    result.putAll(collectTextParts(partContent));
                } else {
                    String mimeType = part.getContentType().split(";")[0].trim().toLowerCase();
                    result.put(mimeType, String.valueOf(partContent));
                }
            }
        }
        return result;
    }

    @Test
    void wraps_mail_exception_into_email_delivery_exception() {
        MimeMessage mime = new MimeMessage(Session.getInstance(new Properties()));
        when(javaMailSender.createMimeMessage()).thenReturn(mime);
        doThrow(new MailSendException("SMTP down")).when(javaMailSender).send(any(MimeMessage.class));
        SmtpEmailSender sender = new SmtpEmailSender(
                javaMailSender,
                new MailProperties(true, "no-reply@example.com", null),
                "smtp.example.com");

        assertThatThrownBy(() -> sender.send(new EmailMessage("user@example.com", "Tiêu đề", "Nội dung")))
                .isInstanceOf(EmailDeliveryException.class)
                .hasCauseInstanceOf(MailSendException.class);
    }
}
