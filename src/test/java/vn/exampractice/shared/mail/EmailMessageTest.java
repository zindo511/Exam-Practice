package vn.exampractice.shared.mail;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Unit test cho {@link EmailMessage}.
 */
class EmailMessageTest {

    @Test
    void trims_recipient_and_subject_but_keeps_body() {
        EmailMessage message = new EmailMessage("  hocsinh@example.com  ", "  Mã xác thực  ", "  Dòng 1\nDòng 2  ");

        assertThat(message.to()).isEqualTo("hocsinh@example.com");
        assertThat(message.subject()).isEqualTo("Mã xác thực");
        assertThat(message.body()).isEqualTo("  Dòng 1\nDòng 2  ");
    }

    @Test
    void rejects_blank_fields() {
        assertThatThrownBy(() -> new EmailMessage(" ", "Tiêu đề", "Nội dung"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new EmailMessage("a@b.com", null, "Nội dung"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new EmailMessage("a@b.com", "Tiêu đề", "   "))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
