package vn.exampractice.identity.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Unit test cho {@link OtpService}: cấp mã 6 chữ số, cooldown, giới hạn theo giờ, xác thực và đếm lần sai.
 */
@ExtendWith(MockitoExtension.class)
class OtpServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-10T08:00:00Z");
    private static final OtpProperties PROPERTIES =
            new OtpProperties(Duration.ofMinutes(10), Duration.ofSeconds(60), 5, 5);

    @Mock
    private OtpRepository repository;

    private OtpService service;

    @BeforeEach
    void setUp() {
        service = new OtpService(repository, PROPERTIES);
    }

    @Test
    void issue_generates_six_digit_code_and_stores_hash_only() {
        when(repository.findTopByUserIdAndPurposeOrderByCreatedAtDesc(7L, OtpPurpose.LINK_EMAIL))
                .thenReturn(Optional.empty());
        when(repository.countByUserIdAndPurposeAndCreatedAtAfter(eq(7L), eq(OtpPurpose.LINK_EMAIL), any()))
                .thenReturn(0L);

        String rawCode = service.issue(7L, OtpPurpose.LINK_EMAIL, "  An@Example.COM ", NOW);

        assertThat(rawCode).matches("^\\d{6}$");
        verify(repository).invalidateActive(7L, OtpPurpose.LINK_EMAIL, NOW);
        verify(repository).deleteOlderThan(7L, NOW.minus(Duration.ofHours(24)));

        ArgumentCaptor<OtpCode> saved = ArgumentCaptor.forClass(OtpCode.class);
        verify(repository).save(saved.capture());
        OtpCode otp = saved.getValue();
        assertThat(otp.getTargetEmail()).isEqualTo("an@example.com");
        assertThat(otp.getCodeHash())
                .isEqualTo(OtpService.hash(7L, OtpPurpose.LINK_EMAIL, "an@example.com", rawCode))
                .isNotEqualTo(rawCode);
        assertThat(otp.getExpiresAt()).isEqualTo(NOW.plus(Duration.ofMinutes(10)));
    }

    @Test
    void issue_rejects_within_resend_cooldown() {
        OtpCode recent = OtpCode.issue(
                7L, OtpPurpose.LINK_EMAIL, "an@example.com", "h".repeat(64), NOW.minusSeconds(30), Duration.ofMinutes(10));
        when(repository.findTopByUserIdAndPurposeOrderByCreatedAtDesc(7L, OtpPurpose.LINK_EMAIL))
                .thenReturn(Optional.of(recent));

        assertError(() -> service.issue(7L, OtpPurpose.LINK_EMAIL, "an@example.com", NOW),
                IdentityErrorCode.OTP_COOLDOWN);
        verify(repository, never()).save(any());
    }

    @Test
    void issue_rejects_when_hourly_limit_reached() {
        when(repository.findTopByUserIdAndPurposeOrderByCreatedAtDesc(7L, OtpPurpose.RESET_PASSWORD))
                .thenReturn(Optional.empty());
        when(repository.countByUserIdAndPurposeAndCreatedAtAfter(
                7L, OtpPurpose.RESET_PASSWORD, NOW.minus(Duration.ofHours(1))))
                .thenReturn(5L);

        assertError(() -> service.issue(7L, OtpPurpose.RESET_PASSWORD, "an@example.com", NOW),
                IdentityErrorCode.OTP_RATE_LIMITED);
        verify(repository, never()).save(any());
    }

    @Test
    void verify_and_consume_marks_matching_otp_used() {
        String codeHash = OtpService.hash(7L, OtpPurpose.LINK_EMAIL, "an@example.com", "123456");
        OtpCode otp = OtpCode.issue(7L, OtpPurpose.LINK_EMAIL, "an@example.com", codeHash, NOW, Duration.ofMinutes(10));
        when(repository.findTopByUserIdAndPurposeAndUsedAtIsNullOrderByCreatedAtDesc(7L, OtpPurpose.LINK_EMAIL))
                .thenReturn(Optional.of(otp));

        Instant verifiedAt = NOW.plusSeconds(45);
        service.verifyAndConsume(7L, OtpPurpose.LINK_EMAIL, "  AN@EXAMPLE.COM ", " 123456 ", verifiedAt);

        assertThat(otp.isUsed()).isTrue();
        assertThat(otp.getUsedAt()).isEqualTo(verifiedAt);
        verify(repository).save(otp);
    }

    @Test
    void verify_rejects_missing_or_expired_otp() {
        when(repository.findTopByUserIdAndPurposeAndUsedAtIsNullOrderByCreatedAtDesc(7L, OtpPurpose.LINK_EMAIL))
                .thenReturn(Optional.empty());
        assertError(() -> service.verifyAndConsume(7L, OtpPurpose.LINK_EMAIL, "an@example.com", "123456", NOW),
                IdentityErrorCode.OTP_INVALID);

        OtpCode expired = OtpCode.issue(
                7L, OtpPurpose.LINK_EMAIL, "an@example.com",
                OtpService.hash(7L, OtpPurpose.LINK_EMAIL, "an@example.com", "123456"),
                NOW.minus(Duration.ofMinutes(11)), Duration.ofMinutes(10));
        when(repository.findTopByUserIdAndPurposeAndUsedAtIsNullOrderByCreatedAtDesc(7L, OtpPurpose.LINK_EMAIL))
                .thenReturn(Optional.of(expired));
        assertError(() -> service.verifyAndConsume(7L, OtpPurpose.LINK_EMAIL, "an@example.com", "123456", NOW),
                IdentityErrorCode.OTP_INVALID);
    }

    @Test
    void wrong_code_increments_failed_attempts_and_exhausts_at_limit() {
        OtpService strict = new OtpService(
                repository, new OtpProperties(Duration.ofMinutes(10), Duration.ofSeconds(60), 2, 5));
        String codeHash = OtpService.hash(7L, OtpPurpose.RESET_PASSWORD, "an@example.com", "654321");
        OtpCode otp = OtpCode.issue(
                7L, OtpPurpose.RESET_PASSWORD, "an@example.com", codeHash, NOW, Duration.ofMinutes(10));
        when(repository.findTopByUserIdAndPurposeAndUsedAtIsNullOrderByCreatedAtDesc(7L, OtpPurpose.RESET_PASSWORD))
                .thenReturn(Optional.of(otp));

        assertError(() -> strict.verifyAndConsume(7L, OtpPurpose.RESET_PASSWORD, "an@example.com", "000000",
                NOW.plusSeconds(10)), IdentityErrorCode.OTP_INVALID);
        assertThat(otp.getFailedAttempts()).isEqualTo(1);
        assertThat(otp.isUsed()).isFalse();

        assertError(() -> strict.verifyAndConsume(7L, OtpPurpose.RESET_PASSWORD, "an@example.com", "111111",
                NOW.plusSeconds(20)), IdentityErrorCode.OTP_ATTEMPTS_EXCEEDED);
        assertThat(otp.getFailedAttempts()).isEqualTo(2);
        assertThat(otp.isUsed()).isTrue();
    }

    @Test
    void verify_rejects_mismatched_target_email() {
        String codeHash = OtpService.hash(7L, OtpPurpose.LINK_EMAIL, "an@example.com", "123456");
        OtpCode otp = OtpCode.issue(7L, OtpPurpose.LINK_EMAIL, "an@example.com", codeHash, NOW, Duration.ofMinutes(10));
        when(repository.findTopByUserIdAndPurposeAndUsedAtIsNullOrderByCreatedAtDesc(7L, OtpPurpose.LINK_EMAIL))
                .thenReturn(Optional.of(otp));

        assertError(() -> service.verifyAndConsume(7L, OtpPurpose.LINK_EMAIL, "khac@example.com", "123456",
                NOW.plusSeconds(10)), IdentityErrorCode.OTP_INVALID);
        assertThat(otp.getFailedAttempts()).isEqualTo(1);
    }

    private static void assertError(org.assertj.core.api.ThrowableAssert.ThrowingCallable call,
                                    IdentityErrorCode code) {
        assertThatThrownBy(call).isInstanceOfSatisfying(BusinessException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(code));
    }
}
