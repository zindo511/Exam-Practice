package vn.exampractice.identity.internal;

import java.time.Duration;
import java.time.Instant;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Unit test cho luật trong entity {@link OtpCode}. Không cần Spring hay database.
 */
class OtpCodeTest {

    private static final Instant NOW = Instant.parse("2026-12-10T08:00:00Z");
    private static final String HASH = "a".repeat(64);

    @Test
    void issue_normalizes_email_and_computes_expiry() {
        OtpCode otp = OtpCode.issue(7L, OtpPurpose.LINK_EMAIL, "  An@Example.COM ", HASH, NOW, Duration.ofMinutes(10));

        assertThat(otp.getUserId()).isEqualTo(7L);
        assertThat(otp.getPurpose()).isEqualTo(OtpPurpose.LINK_EMAIL);
        assertThat(otp.getTargetEmail()).isEqualTo("an@example.com");
        assertThat(otp.getCodeHash()).isEqualTo(HASH);
        assertThat(otp.getFailedAttempts()).isZero();
        assertThat(otp.isUsed()).isFalse();
        assertThat(otp.isExpired(NOW.plusSeconds(599))).isFalse();
        assertThat(otp.isExpired(NOW.plusSeconds(600))).isTrue();
    }

    @Test
    void issue_rejects_non_positive_ttl_or_blank_hash() {
        assertThatThrownBy(() -> OtpCode.issue(7L, OtpPurpose.LINK_EMAIL, "a@b.com", HASH, NOW, Duration.ZERO))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> OtpCode.issue(7L, OtpPurpose.LINK_EMAIL, "a@b.com", " ", NOW, Duration.ofMinutes(5)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void failed_attempts_invalidate_code_when_reaching_limit() {
        OtpCode otp = OtpCode.issue(7L, OtpPurpose.RESET_PASSWORD, "a@b.com", HASH, NOW, Duration.ofMinutes(10));

        assertThat(otp.recordFailedAttempt(3, NOW.plusSeconds(10))).isFalse();
        assertThat(otp.getFailedAttempts()).isEqualTo(1);
        assertThat(otp.isUsed()).isFalse();

        assertThat(otp.recordFailedAttempt(3, NOW.plusSeconds(20))).isFalse();
        assertThat(otp.getFailedAttempts()).isEqualTo(2);
        assertThat(otp.isUsed()).isFalse();

        Instant exhaustedAt = NOW.plusSeconds(30);
        assertThat(otp.recordFailedAttempt(3, exhaustedAt)).isTrue();
        assertThat(otp.getFailedAttempts()).isEqualTo(3);
        assertThat(otp.isUsed()).isTrue();
        assertThat(otp.getUsedAt()).isEqualTo(exhaustedAt);
    }

    @Test
    void mark_used_keeps_first_timestamp() {
        OtpCode otp = OtpCode.issue(7L, OtpPurpose.LINK_EMAIL, "a@b.com", HASH, NOW, Duration.ofMinutes(10));
        Instant first = NOW.plusSeconds(15);

        otp.markUsed(first);
        otp.markUsed(NOW.plusSeconds(60));

        assertThat(otp.getUsedAt()).isEqualTo(first);
    }
}
