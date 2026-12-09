package vn.exampractice.proctoring.internal;

import java.time.Instant;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import vn.exampractice.examination.dto.AttemptState;
import vn.exampractice.examination.dto.AttemptSummary;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Unit test cho {@link ProctorPresence} (ADR-0031). */
class ProctorPresenceTest {

    private static final long SESSION = 5L;
    private static final long STUDENT = 9L;
    private static final long ATTEMPT = 12L;
    private static final Instant START = Instant.parse("2026-12-09T08:00:00Z");
    private static final Instant DEADLINE = Instant.parse("2026-12-09T08:45:00Z");

    @Test
    void returns_null_when_session_is_not_proctored() {
        ProctorPresence presence = ProctorPresence.of(ATTEMPT, SESSION, STUDENT, START.plusSeconds(10), 3);

        ConnectionStatus status = ProctorPresence.statusOf(inProgress(START), presence, false, START.plusSeconds(20));

        assertThat(status).isNull();
    }

    @ParameterizedTest
    @EnumSource(value = AttemptState.class, mode = EnumSource.Mode.EXCLUDE, names = "IN_PROGRESS")
    void returns_null_when_attempt_is_not_in_progress(AttemptState state) {
        AttemptSummary attempt = new AttemptSummary(SESSION, STUDENT, ATTEMPT, state, 10, START, DEADLINE, START);
        ProctorPresence presence = ProctorPresence.of(ATTEMPT, SESSION, STUDENT, START.plusSeconds(10), 3);

        ConnectionStatus status = ProctorPresence.statusOf(attempt, presence, true, START.plusSeconds(20));

        assertThat(status).isNull();
    }

    @Test
    void online_when_last_seen_is_within_threshold_inclusive() {
        Instant lastSeen = START.plusSeconds(30);
        ProctorPresence presence = ProctorPresence.of(ATTEMPT, SESSION, STUDENT, lastSeen, 7);

        assertThat(ProctorPresence.statusOf(inProgress(START), presence, true, lastSeen))
                .isEqualTo(ConnectionStatus.ONLINE);
        assertThat(ProctorPresence.statusOf(inProgress(START), presence, true, lastSeen.plusSeconds(45)))
                .isEqualTo(ConnectionStatus.ONLINE);
    }

    @Test
    void offline_when_last_seen_exceeds_threshold() {
        Instant lastSeen = START.plusSeconds(30);
        ProctorPresence presence = ProctorPresence.of(ATTEMPT, SESSION, STUDENT, lastSeen, 7);

        ConnectionStatus status = ProctorPresence.statusOf(inProgress(START), presence, true, lastSeen.plusSeconds(46));

        assertThat(status).isEqualTo(ConnectionStatus.OFFLINE);
    }

    /** Chưa có heartbeat nào: chờ đủ ngưỡng 45s từ lúc bắt đầu trước khi coi là mất kết nối. */
    @Test
    void uses_started_at_for_grace_period_before_first_heartbeat() {
        AttemptSummary attempt = inProgress(START);

        assertThat(ProctorPresence.statusOf(attempt, null, true, START.plusSeconds(45)))
                .isEqualTo(ConnectionStatus.ONLINE);
        assertThat(ProctorPresence.statusOf(attempt, null, true, START.plusSeconds(46)))
                .isEqualTo(ConnectionStatus.OFFLINE);
    }

    @Test
    void rejects_non_positive_current_question() {
        assertThatThrownBy(() -> ProctorPresence.of(ATTEMPT, SESSION, STUDENT, START, 0))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> ProctorPresence.of(ATTEMPT, SESSION, STUDENT, START, -1))
                .isInstanceOf(IllegalArgumentException.class);
    }

    private static AttemptSummary inProgress(Instant startedAt) {
        return new AttemptSummary(SESSION, STUDENT, ATTEMPT, AttemptState.IN_PROGRESS, 5, startedAt, DEADLINE, null);
    }
}
