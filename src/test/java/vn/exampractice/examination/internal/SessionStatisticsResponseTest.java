package vn.exampractice.examination.internal;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.mockito.quality.Strictness;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.withSettings;
import static vn.exampractice.examination.internal.Grading.AnswerKey.choice;

/** Unit test cho {@link SessionStatisticsResponse}: phân bố điểm và tỉ lệ đúng từng câu. */
class SessionStatisticsResponseTest {

    private static final long SESSION = 7L;
    private static final long ALICE = 11L;
    private static final long BOB = 12L;
    private static final Instant START = Instant.parse("2026-11-25T08:00:00Z");
    private static final Instant SESSION_END = START.plus(Duration.ofHours(2));

    /** Câu 3 đã hủy: mọi bài đều đúng câu này (ADR-0027). */
    private static final Grading GRADING = new Grading(
            Map.of(1L, choice(0), 2L, choice(1), 3L, choice(0).asVoided()), 10);

    @Test
    void bucket_splits_score_scale_into_ten_equal_ranges_and_last_includes_max() {
        assertThat(SessionStatisticsResponse.bucketOf(BigDecimal.ZERO, 10)).isZero();
        assertThat(SessionStatisticsResponse.bucketOf(new BigDecimal("6.99"), 10)).isEqualTo(6);
        assertThat(SessionStatisticsResponse.bucketOf(new BigDecimal("7.00"), 10)).isEqualTo(7);
        assertThat(SessionStatisticsResponse.bucketOf(new BigDecimal("10.00"), 10)).isEqualTo(9);
        assertThat(SessionStatisticsResponse.bucketOf(new BigDecimal("45.00"), 100)).isEqualTo(4);
        assertThat(SessionStatisticsResponse.bucketOf(new BigDecimal("7.50"), 15)).isEqualTo(5);
    }

    /**
     * Alice làm hai lần (6,67 rồi 10), chỉ tính lần cao nhất; Bob bỏ trống câu 1, đúng câu 2 (6,67). Câu 1 chỉ
     * Alice đúng nên là câu khó nhất; câu 3 đã hủy tính đúng cho cả hai.
     */
    @Test
    void counts_each_student_once_by_best_attempt_and_puts_hardest_question_first() {
        Attempt aliceFirst = attempt(ALICE, 1, Map.of(1L, 0, 2L, 0));
        Attempt aliceSecond = attempt(ALICE, 2, Map.of(1L, 0, 2L, 1));
        Attempt bob = attempt(BOB, 1, Map.of(2L, 1));

        SessionStatisticsResponse statistics = SessionStatisticsResponse.of(10,
                List.of(question(1L, 1, false), question(2L, 2, false), question(3L, 3, true)),
                List.of(aliceFirst, aliceSecond, bob));

        assertThat(statistics.maxScore()).isEqualTo(10);
        assertThat(statistics.gradedCount()).isEqualTo(2);
        assertThat(statistics.scoreBuckets()).containsExactly(0L, 0L, 0L, 0L, 0L, 0L, 1L, 0L, 0L, 1L);
        assertThat(statistics.questions()).extracting(SessionStatisticsResponse.QuestionStat::position)
                .containsExactly(1, 2, 3);
        assertThat(statistics.questions()).extracting(SessionStatisticsResponse.QuestionStat::correctCount)
                .containsExactly(1L, 2L, 2L);
        assertThat(statistics.questions()).extracting(SessionStatisticsResponse.QuestionStat::blankCount)
                .containsExactly(1L, 0L, 2L);
        assertThat(statistics.questions()).extracting(SessionStatisticsResponse.QuestionStat::voided)
                .containsExactly(false, false, true);
    }

    @Test
    void no_finished_attempt_gives_empty_buckets_and_zero_correct() {
        SessionStatisticsResponse statistics = SessionStatisticsResponse.of(10, List.of(question(1L, 1, false)), List.of());

        assertThat(statistics.gradedCount()).isZero();
        assertThat(statistics.scoreBuckets()).hasSize(SessionStatisticsResponse.BUCKET_COUNT).containsOnly(0L);
        assertThat(statistics.questions()).singleElement()
                .satisfies(stat -> assertThat(stat.correctCount()).isZero());
    }

    /** @param answers ID câu → lựa chọn của học sinh */
    private static Attempt attempt(long studentId, int attemptNumber, Map<Long, Integer> answers) {
        Attempt attempt = Attempt.start(SESSION, studentId, attemptNumber, 30, SESSION_END, START);
        answers.forEach((questionId, option) -> attempt.saveAnswer(questionId, option, START.plusSeconds(60)));
        attempt.submit(GRADING, START.plusSeconds(120));
        return attempt;
    }

    /** Dùng mock vì ID của câu chỉ có sau khi lưu vào database. */
    private static SessionQuestion question(Long id, int position, boolean voided) {
        SessionQuestion question = mock(SessionQuestion.class, withSettings().strictness(Strictness.LENIENT));
        when(question.getId()).thenReturn(id);
        when(question.getPosition()).thenReturn(position);
        when(question.getContent()).thenReturn("Câu " + position);
        when(question.getType()).thenReturn(QuestionType.SINGLE_CHOICE);
        when(question.isVoided()).thenReturn(voided);
        when(question.answerKey()).thenReturn(GRADING.answerKeys().get(id));
        return question;
    }
}
