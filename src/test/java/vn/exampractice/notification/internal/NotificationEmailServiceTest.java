package vn.exampractice.notification.internal;

import java.time.Instant;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import vn.exampractice.identity.IdentityApi;
import vn.exampractice.identity.dto.EmailContact;
import vn.exampractice.shared.mail.EmailMessage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Ai được gửi email và nội dung gửi đi (ADR-0038). */
@ExtendWith(MockitoExtension.class)
class NotificationEmailServiceTest {

    private static final long EMAIL = 3L;
    private static final long NOTIFICATION = 4L;
    private static final long STUDENT = 5L;
    private static final Instant NOW = Instant.parse("2026-12-22T08:00:00Z");
    private static final Instant START = Instant.parse("2026-12-23T01:00:00Z");
    private static final Instant END = Instant.parse("2026-12-23T02:00:00Z");

    @Mock
    private NotificationEmailRepository emailRepository;

    @Mock
    private NotificationRepository notificationRepository;

    @Mock
    private NotificationPreferenceService preferenceService;

    @Mock
    private IdentityApi identityApi;

    @InjectMocks
    private NotificationEmailService service;

    private final NotificationEmail email = NotificationEmail.queue(NOTIFICATION, END, NOW);

    @Test
    void renders_the_exam_with_vietnam_time_and_escapes_html() {
        notification(NotificationType.EXAM_ASSIGNED, "Toán <b>10</b>\r\nBcc: x");
        when(preferenceService.isEmailEnabled(STUDENT)).thenReturn(true);
        when(identityApi.findEmailContact(STUDENT))
                .thenReturn(Optional.of(new EmailContact("Nguyễn An", "an@example.com")));

        EmailMessage message = service.prepare(EMAIL, NOW).orElseThrow();

        assertThat(message.to()).isEqualTo("an@example.com");
        assertThat(message.subject()).isEqualTo("[Exam-Practice] Bạn được giao kỳ thi mới: Toán <b>10</b> Bcc: x");
        assertThat(message.body()).contains("Nguyễn An", "08:00 ngày 23/12/2026", "09:00 ngày 23/12/2026");
        assertThat(message.htmlBody()).contains("Nguyễn An", "Toán &lt;b&gt;10&lt;/b&gt;", "08:00 ngày 23/12/2026")
                .doesNotContain("<b>10</b>");
        assertThat(email.getStatus()).isEqualTo(EmailStatus.PENDING);
    }

    @Test
    void cancelled_exam_has_its_own_wording() {
        notification(NotificationType.EXAM_CANCELLED, "Toán 10");
        when(preferenceService.isEmailEnabled(STUDENT)).thenReturn(true);
        when(identityApi.findEmailContact(STUDENT))
                .thenReturn(Optional.of(new EmailContact("Nguyễn An", "an@example.com")));

        assertThat(service.prepare(EMAIL, NOW).orElseThrow().subject())
                .isEqualTo("[Exam-Practice] Kỳ thi đã bị hủy: Toán 10");
    }

    @Test
    void person_who_turned_email_off_is_skipped() {
        notification(NotificationType.EXAM_ASSIGNED, "Toán 10");
        when(preferenceService.isEmailEnabled(STUDENT)).thenReturn(false);

        assertThat(service.prepare(EMAIL, NOW)).isEmpty();

        assertThat(email.getStatus()).isEqualTo(EmailStatus.SKIPPED);
        verifyNoInteractions(identityApi);
    }

    @Test
    void person_without_linked_email_is_skipped() {
        notification(NotificationType.EXAM_ASSIGNED, "Toán 10");
        when(preferenceService.isEmailEnabled(STUDENT)).thenReturn(true);
        when(identityApi.findEmailContact(STUDENT)).thenReturn(Optional.empty());

        assertThat(service.prepare(EMAIL, NOW)).isEmpty();

        assertThat(email.getStatus()).isEqualTo(EmailStatus.SKIPPED);
    }

    @Test
    void email_cancelled_since_it_was_listed_is_not_sent() {
        email.skip();
        when(emailRepository.findById(EMAIL)).thenReturn(Optional.of(email));

        assertThat(service.prepare(EMAIL, NOW)).isEmpty();

        verifyNoInteractions(notificationRepository, identityApi);
    }

    private void notification(NotificationType type, String title) {
        when(emailRepository.findById(EMAIL)).thenReturn(Optional.of(email));
        when(notificationRepository.findById(NOTIFICATION))
                .thenReturn(Optional.of(Notification.aboutSession(STUDENT, type, 7L, title, START, END, NOW)));
    }
}
