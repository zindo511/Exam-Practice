package vn.exampractice.notification.internal;

import java.time.Duration;
import java.time.Instant;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** Luật thử lại và hết hạn của {@link NotificationEmail}. */
class NotificationEmailTest {

    private static final Instant NOW = Instant.parse("2026-12-22T08:00:00Z");
    private static final Instant EXPIRES = NOW.plus(Duration.ofDays(1));

    private final NotificationEmail email = NotificationEmail.queue(4L, EXPIRES, NOW);

    @Test
    void retries_after_one_five_and_thirty_minutes_then_gives_up() {
        for (int minutes : new int[]{1, 5, 30}) {
            email.markAttemptFailed(NOW);
            assertThat(email.getStatus()).isEqualTo(EmailStatus.PENDING);
            assertThat(email.getNextAttemptAt()).isEqualTo(NOW.plus(Duration.ofMinutes(minutes)));
        }

        email.markAttemptFailed(NOW);

        assertThat(email.getStatus()).isEqualTo(EmailStatus.FAILED);
        assertThat(email.getAttempts()).isEqualTo(4);
    }

    @Test
    void cannot_be_sent_from_the_moment_it_expires() {
        assertThat(email.canSend(EXPIRES.minusSeconds(1))).isTrue();
        assertThat(email.canSend(EXPIRES)).isFalse();
    }

    @Test
    void sent_email_stays_sent() {
        email.markSent(NOW);

        email.skip();
        email.markAttemptFailed(NOW);

        assertThat(email.getStatus()).isEqualTo(EmailStatus.SENT);
        assertThat(email.getSentAt()).isEqualTo(NOW);
        assertThat(email.canSend(NOW)).isFalse();
    }
}
