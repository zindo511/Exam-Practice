package vn.exampractice.identity.internal;

import java.time.Duration;
import java.time.Instant;

import org.junit.jupiter.api.Test;
import vn.exampractice.shared.mail.EmailMessage;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Unit test cho {@link OtpEmailTemplate}: kiểm tra cả bản văn bản thuần lẫn HTML và thoát ký tự HTML.
 */
class OtpEmailTemplateTest {

    private static final Instant NOW = Instant.parse("2026-12-14T08:00:00Z");

    @Test
    void link_email_builds_plain_and_html_with_code_and_escapes_full_name() {
        UserAccount user = UserAccount.register(
                "hs.an", "hash", "An <script>alert('x')</script> & \"B\"", Role.STUDENT, NOW);

        EmailMessage message = OtpEmailTemplate.linkEmail(user, "an@example.com", "482910", Duration.ofMinutes(10));

        assertThat(message.to()).isEqualTo("an@example.com");
        assertThat(message.subject()).contains("liên kết email");
        assertThat(message.body()).contains("482910", "@hs.an", "10 phút");
        assertThat(message.htmlBody())
                .isNotNull()
                .contains("<!DOCTYPE html>")
                .contains("482910")
                .contains("@hs.an")
                .contains("10 phút")
                .contains("An &lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt; &amp; &quot;B&quot;")
                .doesNotContain("<script>");
    }

    @Test
    void reset_password_builds_plain_and_html_with_seconds_when_sub_minute() {
        UserAccount user = UserAccount.register("gv.binh", "hash", "Trần Bình", Role.TEACHER, NOW);

        EmailMessage message = OtpEmailTemplate.resetPassword(user, "binh@example.com", "739201", Duration.ofSeconds(90));

        assertThat(message.to()).isEqualTo("binh@example.com");
        assertThat(message.subject()).contains("đặt lại mật khẩu");
        assertThat(message.body()).contains("Trần Bình", "@gv.binh", "739201", "90 giây");
        assertThat(message.htmlBody())
                .isNotNull()
                .contains("Đặt lại mật khẩu")
                .contains("Trần Bình")
                .contains("@gv.binh")
                .contains("739201")
                .contains("90 giây");
    }
}
