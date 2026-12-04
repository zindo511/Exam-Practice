package vn.exampractice.examination.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static vn.exampractice.examination.internal.Grading.AnswerKey.choice;

/** Unit test cho {@link StudentAttempts}: lần mới nhất và lần đại diện (ADR-0026). */
class StudentAttemptsTest {

    private static final Instant START = Instant.parse("2026-12-04T08:00:00Z");
    private static final Instant SESSION_END = START.plus(Duration.ofHours(2));
    /** Hai câu, thang 10. */
    private static final Grading GRADING = new Grading(Map.of(1L, choice(0), 2L, choice(1)), 10);

    @Test
    void best_is_the_highest_score_and_the_earlier_attempt_on_a_tie() {
        Attempt five = submitted(1, 0, 0);
        Attempt tenFirst = submitted(2, 0, 1);
        Attempt tenAgain = submitted(3, 0, 1);

        StudentAttempts attempts = StudentAttempts.of(List.of(tenAgain, five, tenFirst));

        assertThat(attempts.best()).isSameAs(tenFirst);
        assertThat(attempts.latest()).isSameAs(tenAgain);
        assertThat(attempts.count()).isEqualTo(3);
    }

    @Test
    void attempt_in_progress_is_latest_but_never_best() {
        Attempt done = submitted(1, 0, 0);
        Attempt inProgress = Attempt.start(7L, 9L, 2, 30, SESSION_END, START);

        StudentAttempts attempts = StudentAttempts.of(List.of(done, inProgress));

        assertThat(attempts.latest()).isSameAs(inProgress);
        assertThat(attempts.best()).isSameAs(done);
    }

    @Test
    void no_best_before_any_attempt_finishes() {
        StudentAttempts attempts = StudentAttempts.of(List.of(Attempt.start(7L, 9L, 1, 30, SESSION_END, START)));

        assertThat(attempts.best()).isNull();
    }

    @Test
    void groups_attempts_by_student_and_by_session() {
        Attempt alice = Attempt.start(7L, 1L, 1, 30, SESSION_END, START);
        Attempt bob = Attempt.start(7L, 2L, 1, 30, SESSION_END, START);
        Attempt aliceElsewhere = Attempt.start(8L, 1L, 1, 30, SESSION_END, START);

        assertThat(StudentAttempts.byStudent(List.of(alice, bob))).containsOnlyKeys(1L, 2L);
        assertThat(StudentAttempts.bySession(List.of(alice, aliceElsewhere))).containsOnlyKeys(7L, 8L);
    }

    @Test
    void empty_list_is_rejected() {
        assertThatThrownBy(() -> StudentAttempts.of(List.of())).isInstanceOf(IllegalArgumentException.class);
    }

    private static Attempt submitted(int number, int answer1, int answer2) {
        Attempt attempt = Attempt.start(7L, 9L, number, 30, SESSION_END, START);
        attempt.saveAnswer(1L, answer1, START.plusSeconds(60));
        attempt.saveAnswer(2L, answer2, START.plusSeconds(60));
        attempt.submit(GRADING, START.plusSeconds(120));
        return attempt;
    }
}
