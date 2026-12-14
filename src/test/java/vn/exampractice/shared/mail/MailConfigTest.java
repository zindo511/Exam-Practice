package vn.exampractice.shared.mail;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kiểm tra {@link MailConfig} chọn đúng bản cài đặt {@link EmailSender} theo cấu hình {@code app.mail.enabled}.
 */
class MailConfigTest {

    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withUserConfiguration(MailConfig.class);

    @Test
    void uses_logging_sender_by_default_without_java_mail_sender() {
        runner.run(context -> {
            assertThat(context).hasSingleBean(EmailSender.class);
            assertThat(context.getBean(EmailSender.class)).isInstanceOf(LoggingEmailSender.class);
        });
    }

    @Test
    void uses_logging_sender_when_disabled() {
        runner.withPropertyValues("app.mail.enabled=false")
                .run(context -> {
                    assertThat(context).hasSingleBean(EmailSender.class);
                    assertThat(context.getBean(EmailSender.class)).isInstanceOf(LoggingEmailSender.class);
                });
    }

    @Test
    void uses_smtp_sender_when_enabled_with_required_properties() {
        runner.withBean(JavaMailSender.class, JavaMailSenderImpl::new)
                .withPropertyValues(
                        "app.mail.enabled=true",
                        "spring.mail.host=smtp.example.com",
                        "app.mail.from=no-reply@example.com")
                .run(context -> {
                    assertThat(context).hasSingleBean(EmailSender.class);
                    assertThat(context.getBean(EmailSender.class)).isInstanceOf(SmtpEmailSender.class);
                });
    }

    @Test
    void fails_context_startup_when_enabled_but_missing_from() {
        runner.withBean(JavaMailSender.class, JavaMailSenderImpl::new)
                .withPropertyValues(
                        "app.mail.enabled=true",
                        "spring.mail.host=smtp.example.com")
                .run(context -> assertThat(context).hasFailed());
    }
}
