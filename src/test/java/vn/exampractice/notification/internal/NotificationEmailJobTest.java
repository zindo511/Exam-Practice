package vn.exampractice.notification.internal;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Limit;
import vn.exampractice.shared.mail.EmailDeliveryException;
import vn.exampractice.shared.mail.EmailMessage;
import vn.exampractice.shared.mail.EmailSender;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Gửi lần lượt, giữ giới hạn mỗi ngày, một email lỗi không làm dừng cả lượt (ADR-0038). */
@ExtendWith(MockitoExtension.class)
class NotificationEmailJobTest {

    /** 01:00 ngày 23/12 giờ Việt Nam. */
    private static final Instant NOW = Instant.parse("2026-12-22T18:00:00Z");
    private static final Instant START_OF_DAY_IN_VIETNAM = Instant.parse("2026-12-22T17:00:00Z");
    private static final int DAILY_LIMIT = 200;

    @Mock
    private NotificationEmailRepository repository;

    @Mock
    private NotificationEmailService service;

    @Mock
    private EmailSender emailSender;

    private NotificationEmailJob job;

    @BeforeEach
    void setUp() {
        job = new NotificationEmailJob(repository, service, emailSender, new NotificationEmailProperties(DAILY_LIMIT));
        lenient().when(service.prepare(anyLong(), eq(NOW)))
                .thenAnswer(call -> Optional.of(message(call.getArgument(0))));
    }

    @Test
    void expired_emails_are_dropped_before_sending() {
        due(1L);

        assertThat(job.runOnce(NOW)).isEqualTo(1);

        InOrder order = inOrder(service, repository, emailSender);
        order.verify(service).skipExpired(NOW);
        order.verify(repository).findDueIds(eq(NOW), any(Limit.class));
        order.verify(emailSender).send(message(1L));
        order.verify(service).markSent(1L, NOW);
    }

    @Test
    void failed_email_is_rescheduled_and_the_rest_are_still_sent() {
        due(1L, 2L);
        doThrow(new EmailDeliveryException("SMTP lỗi", null)).when(emailSender).send(message(1L));

        assertThat(job.runOnce(NOW)).isEqualTo(1);

        verify(service).markAttemptFailed(1L, NOW);
        verify(service, never()).markSent(1L, NOW);
        verify(service).markSent(2L, NOW);
    }

    @Test
    void database_error_on_one_email_does_not_stop_the_others() {
        due(1L, 2L);
        when(service.prepare(1L, NOW)).thenThrow(new IllegalStateException("database lỗi"));

        assertThat(job.runOnce(NOW)).isEqualTo(1);

        verify(service, never()).markAttemptFailed(1L, NOW);
        verify(service).markSent(2L, NOW);
    }

    @Test
    void stops_at_the_daily_limit_counted_from_midnight_in_vietnam() {
        due(1L, 2L, 3L);
        when(repository.countByStatusAndSentAtGreaterThanEqual(EmailStatus.SENT, START_OF_DAY_IN_VIETNAM))
                .thenReturn(DAILY_LIMIT - 2L);

        assertThat(job.runOnce(NOW)).isEqualTo(2);

        verify(service, never()).prepare(3L, NOW);
    }

    @Test
    void skipped_email_does_not_use_the_daily_limit() {
        due(1L, 2L);
        when(repository.countByStatusAndSentAtGreaterThanEqual(EmailStatus.SENT, START_OF_DAY_IN_VIETNAM))
                .thenReturn(DAILY_LIMIT - 1L);
        when(service.prepare(1L, NOW)).thenReturn(Optional.empty());

        assertThat(job.runOnce(NOW)).isEqualTo(1);

        verify(service).markSent(2L, NOW);
    }

    @Test
    void nothing_due_sends_nothing() {
        due();

        assertThat(job.runOnce(NOW)).isZero();

        verifyNoInteractions(emailSender);
    }

    private void due(Long... ids) {
        when(repository.findDueIds(eq(NOW), any(Limit.class))).thenReturn(List.of(ids));
    }

    private static EmailMessage message(Long id) {
        return new EmailMessage("hs" + id + "@example.com", "Tiêu đề", "Nội dung");
    }
}
