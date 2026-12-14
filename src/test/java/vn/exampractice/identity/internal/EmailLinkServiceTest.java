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
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.error.CommonErrorCode;
import vn.exampractice.shared.error.ErrorCode;
import vn.exampractice.shared.mail.EmailDeliveryException;
import vn.exampractice.shared.mail.EmailMessage;
import vn.exampractice.shared.mail.EmailSender;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Unit test cho {@link EmailLinkService}: yêu cầu mã OTP và xác nhận liên kết/đổi email.
 */
@ExtendWith(MockitoExtension.class)
class EmailLinkServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-10T08:00:00Z");

    @Mock
    private UserAccountRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private OtpService otpService;

    @Mock
    private EmailSender emailSender;

    @InjectMocks
    private EmailLinkService service;

    @Test
    void request_code_verifies_password_issues_otp_and_sends_email() {
        UserAccount an = UserAccount.register("hocsinh01", "hash", "Nguyễn An", Role.STUDENT, NOW);
        when(userRepository.findById(7L)).thenReturn(Optional.of(an));
        when(passwordEncoder.matches("mat-khau", "hash")).thenReturn(true);
        when(userRepository.existsByEmail("an@example.com")).thenReturn(false);
        when(otpService.issue(eq(an.getId()), eq(OtpPurpose.LINK_EMAIL), eq("an@example.com"), any()))
                .thenReturn("482910");
        when(otpService.ttl()).thenReturn(Duration.ofMinutes(10));

        service.requestCode(7L, "  An@Example.COM ", "mat-khau");

        ArgumentCaptor<EmailMessage> sent = ArgumentCaptor.forClass(EmailMessage.class);
        verify(emailSender).send(sent.capture());
        assertThat(sent.getValue().to()).isEqualTo("an@example.com");
        assertThat(sent.getValue().subject()).contains("liên kết email");
        assertThat(sent.getValue().body())
                .contains("Nguyễn An")
                .contains("@hocsinh01")
                .contains("482910")
                .contains("10 phút");
    }

    @Test
    void request_code_with_wrong_password_issues_nothing() {
        UserAccount an = UserAccount.register("hocsinh01", "hash", "Nguyễn An", Role.STUDENT, NOW);
        when(userRepository.findById(7L)).thenReturn(Optional.of(an));
        when(passwordEncoder.matches("sai", "hash")).thenReturn(false);

        assertError(() -> service.requestCode(7L, "an@example.com", "sai"), IdentityErrorCode.WRONG_PASSWORD);
        verifyNoInteractions(otpService, emailSender);
    }

    @Test
    void request_code_rejects_same_linked_email_or_taken_email() {
        UserAccount an = UserAccount.register("hocsinh01", "hash", "Nguyễn An", Role.STUDENT, NOW);
        an.linkEmail("cu@example.com");
        when(userRepository.findById(7L)).thenReturn(Optional.of(an));
        when(passwordEncoder.matches("mat-khau", "hash")).thenReturn(true);

        assertError(() -> service.requestCode(7L, "  CU@EXAMPLE.COM ", "mat-khau"),
                IdentityErrorCode.EMAIL_ALREADY_LINKED);

        when(userRepository.existsByEmail("nguoi-khac@example.com")).thenReturn(true);
        assertError(() -> service.requestCode(7L, "nguoi-khac@example.com", "mat-khau"),
                IdentityErrorCode.EMAIL_TAKEN);
        verifyNoInteractions(otpService, emailSender);
    }

    @Test
    void request_code_translates_mail_delivery_failure_to_503() {
        UserAccount an = UserAccount.register("hocsinh01", "hash", "Nguyễn An", Role.STUDENT, NOW);
        when(userRepository.findById(7L)).thenReturn(Optional.of(an));
        when(passwordEncoder.matches("mat-khau", "hash")).thenReturn(true);
        when(userRepository.existsByEmail("an@example.com")).thenReturn(false);
        when(otpService.issue(eq(an.getId()), eq(OtpPurpose.LINK_EMAIL), eq("an@example.com"), any()))
                .thenReturn("123456");
        when(otpService.ttl()).thenReturn(Duration.ofMinutes(10));
        doThrow(new EmailDeliveryException("SMTP down", new RuntimeException()))
                .when(emailSender).send(any());

        assertError(() -> service.requestCode(7L, "an@example.com", "mat-khau"),
                IdentityErrorCode.EMAIL_SEND_FAILED);
    }

    @Test
    void confirm_links_or_replaces_email_after_verifying_otp() {
        UserAccount an = UserAccount.register("hocsinh01", "hash", "Nguyễn An", Role.STUDENT, NOW);
        an.linkEmail("cu@example.com");
        when(userRepository.findById(7L)).thenReturn(Optional.of(an));
        when(userRepository.existsByEmail("moi@example.com")).thenReturn(false);

        UserResponse updated = service.confirm(7L, "  Moi@Example.COM ", "482910");

        verify(otpService).verifyAndConsume(eq(an.getId()), eq(OtpPurpose.LINK_EMAIL), eq("moi@example.com"),
                eq("482910"), any());
        verify(userRepository).saveAndFlush(an);
        assertThat(an.getEmail()).isEqualTo("moi@example.com");
        assertThat(updated.email()).isEqualTo("moi@example.com");
    }

    @Test
    void confirm_rejects_taken_email_before_consuming_otp() {
        UserAccount an = UserAccount.register("hocsinh01", "hash", "Nguyễn An", Role.STUDENT, NOW);
        when(userRepository.findById(7L)).thenReturn(Optional.of(an));
        when(userRepository.existsByEmail("trung@example.com")).thenReturn(true);

        assertError(() -> service.confirm(7L, "trung@example.com", "482910"), IdentityErrorCode.EMAIL_TAKEN);
        verifyNoInteractions(otpService);
        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void confirm_maps_concurrent_unique_violation_to_email_taken() {
        UserAccount an = UserAccount.register("hocsinh01", "hash", "Nguyễn An", Role.STUDENT, NOW);
        when(userRepository.findById(7L)).thenReturn(Optional.of(an));
        when(userRepository.existsByEmail("moi@example.com")).thenReturn(false);
        doThrow(new DataIntegrityViolationException("uk_identity_user_email"))
                .when(userRepository).saveAndFlush(an);

        assertError(() -> service.confirm(7L, "moi@example.com", "482910"), IdentityErrorCode.EMAIL_TAKEN);
    }

    @Test
    void missing_user_is_unauthenticated() {
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        assertError(() -> service.requestCode(99L, "an@example.com", "mat-khau"), CommonErrorCode.UNAUTHENTICATED);
        assertError(() -> service.confirm(99L, "an@example.com", "123456"), CommonErrorCode.UNAUTHENTICATED);
    }

    private static void assertError(org.assertj.core.api.ThrowableAssert.ThrowingCallable call, ErrorCode code) {
        assertThatThrownBy(call).isInstanceOfSatisfying(BusinessException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(code));
    }
}
