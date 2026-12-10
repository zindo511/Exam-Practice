package vn.exampractice.shared.mail;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.mail.javamail.JavaMailSender;

/**
 * Chọn bản cài đặt {@link EmailSender} theo {@code app.mail.enabled}: gửi qua SMTP thật khi bật,
 * hoặc ghi ra log khi tắt (mặc định).
 */
@Configuration
@EnableConfigurationProperties(MailProperties.class)
class MailConfig {

    @Bean
    @ConditionalOnProperty(name = "app.mail.enabled", havingValue = "true")
    EmailSender smtpEmailSender(JavaMailSender javaMailSender,
                                MailProperties properties,
                                @Value("${spring.mail.host:}") String host) {
        return new SmtpEmailSender(javaMailSender, properties, host);
    }

    @Bean
    @ConditionalOnProperty(name = "app.mail.enabled", havingValue = "false", matchIfMissing = true)
    EmailSender loggingEmailSender() {
        return new LoggingEmailSender();
    }
}
