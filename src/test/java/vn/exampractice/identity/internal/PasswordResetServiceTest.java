package vn.exampractice.identity.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.error.ErrorCode;
import vn.exampractice.shared.mail.EmailDeliveryException;
import vn.exampractice.shared.mail.EmailMessage;
import vn.exampractice.shared.mail.EmailSender;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Unit test cho {@link PasswordResetService}: đủ 3 bước quên mật khẩu, chống dò email và chống dùng lại resetToken.
 */
@ExtendWith(MockitoExtension.class)
class PasswordResetServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-10T08:00:00Z");

    @Mock
    private UserAccountRepository userRepository;

    @Mock
    private OtpService otpService;

    @Mock
    private JwtService jwtService;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private RefreshTokenService refreshTokenService;

    @Mock
    private EmailSender emailSender;

    @InjectMocks
    private PasswordResetService service;

    @Test
    void request_otp_sends_email_for_active_and_pending_accounts() {
        UserAccount teacher = UserAccount.register("gv.binh", "hash", "Trần Bình", Role.TEACHER, NOW);
        teacher.linkEmail("binh@example.com");
        when(userRepository.findByEmail("binh@example.com")).thenReturn(Optional.of(teacher));
        when(otpService.issue(eq(teacher.getId()), eq(OtpPurpose.RESET_PASSWORD), eq("binh@example.com"), any()))
                .thenReturn("739201");
        when(otpService.ttl()).thenReturn(Duration.ofMinutes(10));

        service.requestOtp("  Binh@Example.COM ");

        ArgumentCaptor<EmailMessage> sent = ArgumentCaptor.forClass(EmailMessage.class);
        verify(emailSender).send(sent.capture());
        assertThat(sent.getValue().to()).isEqualTo("binh@example.com");
        assertThat(sent.getValue().subject()).contains("đặt lại mật khẩu");
        assertThat(sent.getValue().body())
                .contains("Trần Bình")
                .contains("@gv.binh")
                .contains("739201")
                .contains("10 phút");
    }

    @Test
    void request_otp_is_silent_for_unknown_email_or_locked_account() {
        when(userRepository.findByEmail("khong-co@example.com")).thenReturn(Optional.empty());
        UserAccount locked = UserAccount.register("hs.khoa", "hash", "Lê Khóa", Role.STUDENT, NOW);
        locked.linkEmail("khoa@example.com");
        locked.lock();
        when(userRepository.findByEmail("khoa@example.com")).thenReturn(Optional.of(locked));

        service.requestOtp("khong-co@example.com");
        service.requestOtp("khoa@example.com");

        verifyNoInteractions(otpService, emailSender);
    }

    @Test
    void request_otp_translates_mail_delivery_failure_to_503() {
        UserAccount an = UserAccount.register("hs.an", "hash", "Nguyễn An", Role.STUDENT, NOW);
        an.linkEmail("an@example.com");
        when(userRepository.findByEmail("an@example.com")).thenReturn(Optional.of(an));
        when(otpService.issue(eq(an.getId()), eq(OtpPurpose.RESET_PASSWORD), eq("an@example.com"), any()))
                .thenReturn("123456");
        when(otpService.ttl()).thenReturn(Duration.ofMinutes(10));
        doThrow(new EmailDeliveryException("SMTP down", new RuntimeException())).when(emailSender).send(any());

        assertError(() -> service.requestOtp("an@example.com"), IdentityErrorCode.EMAIL_SEND_FAILED);
    }

    @Test
    void verify_otp_consumes_code_and_returns_short_lived_reset_token() {
        UserAccount an = UserAccount.register("hs.an", "hash-cu", "Nguyễn An", Role.STUDENT, NOW);
        an.linkEmail("an@example.com");
        when(userRepository.findByEmail("an@example.com")).thenReturn(Optional.of(an));
        when(jwtService.issuePasswordResetToken(an.getId(), "hash-cu")).thenReturn("reset-jwt");
        when(jwtService.resetTokenExpirationSeconds()).thenReturn(300L);

        ResetTokenResponse response = service.verifyOtp("  AN@EXAMPLE.COM ", "739201");

        verify(otpService).verifyAndConsume(eq(an.getId()), eq(OtpPurpose.RESET_PASSWORD), eq("an@example.com"),
                eq("739201"), any());
        assertThat(response).isEqualTo(new ResetTokenResponse("reset-jwt", 300L));
    }

    @Test
    void verify_otp_returns_otp_invalid_for_unknown_or_locked_account() {
        when(userRepository.findByEmail("la@example.com")).thenReturn(Optional.empty());
        UserAccount locked = UserAccount.register("hs.khoa", "hash", "Lê Khóa", Role.STUDENT, NOW);
        locked.linkEmail("khoa@example.com");
        locked.lock();
        when(userRepository.findByEmail("khoa@example.com")).thenReturn(Optional.of(locked));

        assertError(() -> service.verifyOtp("la@example.com", "123456"), IdentityErrorCode.OTP_INVALID);
        assertError(() -> service.verifyOtp("khoa@example.com", "123456"), IdentityErrorCode.OTP_INVALID);
        verifyNoInteractions(otpService, jwtService);
    }

    @Test
    void reset_password_changes_password_and_revokes_all_sessions() {
        UserAccount an = UserAccount.register("hs.an", "hash-cu", "Nguyễn An", Role.STUDENT, NOW);
        String fingerprint = JwtService.passwordFingerprint("hash-cu");
        when(jwtService.parsePasswordResetToken("reset-jwt"))
                .thenReturn(Optional.of(new JwtService.PasswordResetClaims(9L, fingerprint)));
        when(userRepository.findById(9L)).thenReturn(Optional.of(an));
        when(passwordEncoder.encode("mat-khau-moi")).thenReturn("hash-moi");

        service.resetPassword("reset-jwt", "mat-khau-moi");

        assertThat(an.getPasswordHash()).isEqualTo("hash-moi");
        verify(refreshTokenService).revokeAll(eq(an.getId()), any());
        verify(otpService).invalidateActive(eq(an.getId()), eq(OtpPurpose.RESET_PASSWORD), any());
    }

    @Test
    void reset_password_rejects_invalid_token_locked_user_or_reused_token_after_password_change() {
        when(jwtService.parsePasswordResetToken("bad-token")).thenReturn(Optional.empty());
        assertError(() -> service.resetPassword("bad-token", "mat-khau-moi"), IdentityErrorCode.RESET_TOKEN_INVALID);

        UserAccount an = UserAccount.register("hs.an", "hash-moi", "Nguyễn An", Role.STUDENT, NOW);
        String oldFingerprint = JwtService.passwordFingerprint("hash-cu");
        when(jwtService.parsePasswordResetToken("reused-token"))
                .thenReturn(Optional.of(new JwtService.PasswordResetClaims(9L, oldFingerprint)));
        when(userRepository.findById(9L)).thenReturn(Optional.of(an));
        assertError(() -> service.resetPassword("reused-token", "mat-khau-khac"),
                IdentityErrorCode.RESET_TOKEN_INVALID);

        UserAccount locked = UserAccount.register("hs.khoa", "hash-cu", "Lê Khóa", Role.STUDENT, NOW);
        locked.lock();
        when(jwtService.parsePasswordResetToken("locked-token"))
                .thenReturn(Optional.of(new JwtService.PasswordResetClaims(10L, oldFingerprint)));
        when(userRepository.findById(10L)).thenReturn(Optional.of(locked));
        assertError(() -> service.resetPassword("locked-token", "mat-khau-khac"),
                IdentityErrorCode.RESET_TOKEN_INVALID);

        verifyNoInteractions(passwordEncoder, refreshTokenService, otpService);
    }

    private static void assertError(org.assertj.core.api.ThrowableAssert.ThrowingCallable call, ErrorCode code) {
        assertThatThrownBy(call).isInstanceOfSatisfying(BusinessException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(code));
    }
}
