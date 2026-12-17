package vn.exampractice.examination.internal;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static vn.exampractice.examination.internal.Grading.AnswerKey.choice;

/**
 * Unit test cho {@link Attempt} (state-machines.md mục 2, ADR-0013) và {@link Grading} (ADR-0016).
 * Không cần Spring hay database.
 */
class AttemptTest {

    private static final Instant NOW = Instant.parse("2026-11-18T08:00:00Z");
    private static final Instant SESSION_END = NOW.plus(Duration.ofHours(2));
    /** Ba câu, đáp án đúng lần lượt 0, 1, 0; thang 20. */
    private static final Grading GRADING = new Grading(Map.of(1L, choice(0), 2L, choice(1), 3L, choice(0)), 20);

    @Test
    void deadline_is_start_plus_duration_but_never_after_session_end() {
        assertThat(Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW).getDeadline()).isEqualTo(NOW.plus(Duration.ofMinutes(45)));

        Instant lateStart = SESSION_END.minus(Duration.ofMinutes(10));
        assertThat(Attempt.start(5L, 9L, 1, 45, SESSION_END, lateStart).getDeadline()).isEqualTo(SESSION_END);
    }

    @Test
    void new_attempt_is_in_progress_without_result() {
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);

        assertThat(attempt.getStatus()).isEqualTo(AttemptStatus.IN_PROGRESS);
        assertThat(attempt.getSubmittedAt()).isNull();
        assertThat(attempt.getScore()).isNull();
        assertThat(attempt.answeredCount()).isZero();
    }

    @Test
    void saving_an_answer_twice_changes_it_instead_of_adding() {
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);

        attempt.saveAnswer(1L, 2, NOW.plusSeconds(10));
        attempt.saveAnswer(1L, 0, NOW.plusSeconds(20));

        assertThat(attempt.answeredCount()).isEqualTo(1);
        assertThat(attempt.answerTo(1L)).hasValueSatisfying(a -> {
            assertThat(a.getSelectedOption()).isZero();
            assertThat(a.getSavedAt()).isEqualTo(NOW.plusSeconds(20));
        });
    }

    /** ADR-0013: ân hạn 5 giây sau hạn chót cho độ trễ mạng. */
    @Test
    void writes_are_accepted_up_to_5_seconds_after_deadline() {
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);
        Instant deadline = attempt.getDeadline();

        attempt.saveAnswer(1L, 0, deadline.plusSeconds(5));
        expect(ExaminationErrorCode.ATTEMPT_EXPIRED, () -> attempt.saveAnswer(2L, 1, deadline.plusSeconds(6)));
        expect(ExaminationErrorCode.ATTEMPT_EXPIRED, () -> attempt.submit(GRADING, deadline.plusSeconds(6)));
    }

    /**
     * Job chỉ chốt khi học sinh không còn ghi được nữa: mọi thời điểm học sinh còn nộp được thì job
     * chưa được chốt, và ngược lại (ADR-0013).
     */
    @Test
    void job_may_expire_only_after_the_grace_period_ends() {
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);
        Instant deadline = attempt.getDeadline();

        assertThat(attempt.isOverdue(deadline)).isFalse();
        assertThat(attempt.isOverdue(deadline.plusSeconds(5))).isFalse();
        assertThat(attempt.isOverdue(deadline.plusSeconds(5).plusMillis(1))).isTrue();

        attempt.submit(GRADING, deadline.plusSeconds(5));
        assertThat(attempt.isOverdue(deadline.plusSeconds(60))).as("bài đã nộp").isFalse();
    }

    @Test
    void submit_grades_on_the_session_scale() {
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);
        attempt.saveAnswer(1L, 0, NOW);
        attempt.saveAnswer(2L, 1, NOW);
        attempt.saveAnswer(3L, 1, NOW);

        attempt.submit(GRADING, NOW.plusSeconds(60));

        assertThat(attempt.getStatus()).isEqualTo(AttemptStatus.SUBMITTED);
        assertThat(attempt.getSubmittedAt()).isEqualTo(NOW.plusSeconds(60));
        assertThat(attempt.getCorrectCount()).isEqualTo(2);
        assertThat(attempt.getScore()).isEqualTo(new BigDecimal("13.33"));
    }

    @Test
    void nothing_can_be_written_after_submit() {
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);
        attempt.submit(GRADING, NOW);

        expect(ExaminationErrorCode.ATTEMPT_ALREADY_SUBMITTED, () -> attempt.saveAnswer(1L, 0, NOW));
        expect(ExaminationErrorCode.ATTEMPT_ALREADY_SUBMITTED, () -> attempt.submit(GRADING, NOW));
    }

    /** Câu bỏ trống tính là sai (ADR-0016). */
    @Test
    void expire_grades_saved_answers_and_counts_blank_as_wrong() {
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);
        attempt.saveAnswer(2L, 1, NOW);

        attempt.expire(GRADING, attempt.getDeadline());

        assertThat(attempt.getStatus()).isEqualTo(AttemptStatus.EXPIRED);
        assertThat(attempt.getSubmittedAt()).isEqualTo(attempt.getDeadline());
        assertThat(attempt.getCorrectCount()).isEqualTo(1);
        assertThat(attempt.getScore()).isEqualTo(new BigDecimal("6.67"));
        expect(ExaminationErrorCode.ATTEMPT_EXPIRED, () -> attempt.saveAnswer(1L, 0, NOW));
        assertThatThrownBy(() -> attempt.expire(GRADING, NOW)).isInstanceOf(IllegalStateException.class);
    }

    /** ADR-0018: cộng giờ dời hạn chót, được phép vượt giờ đóng kỳ thi. */
    @Test
    void extend_time_moves_the_deadline_even_past_session_end() {
        Attempt attempt = Attempt.start(5L, 9L, 1, 120, SESSION_END, NOW);
        assertThat(attempt.getDeadline()).isEqualTo(SESSION_END);

        attempt.extendTime(10, SESSION_END.minusSeconds(60));

        assertThat(attempt.getDeadline()).isEqualTo(SESSION_END.plus(Duration.ofMinutes(10)));
        attempt.saveAnswer(1L, 0, SESSION_END.plus(Duration.ofMinutes(5)));
        assertThat(attempt.isOverdue(SESSION_END.plus(Duration.ofMinutes(5)))).isFalse();
    }

    /** Sau hạn chót (kể cả trong ân hạn) không cộng giờ được: trình duyệt đã tự nộp khi đồng hồ về 0. */
    @Test
    void extend_time_is_refused_after_the_deadline_or_when_finished() {
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);
        Instant deadline = attempt.getDeadline();

        attempt.extendTime(1, deadline);
        expect(ExaminationErrorCode.ATTEMPT_EXPIRED, () -> attempt.extendTime(1, attempt.getDeadline().plusSeconds(1)));
        assertThatThrownBy(() -> attempt.extendTime(0, NOW)).isInstanceOf(IllegalArgumentException.class);

        attempt.submit(GRADING, NOW);
        expect(ExaminationErrorCode.ATTEMPT_ALREADY_SUBMITTED, () -> attempt.extendTime(5, NOW));
    }

    @Test
    void lock_ends_the_attempt_now_and_grades_saved_answers() {
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);
        attempt.saveAnswer(1L, 0, NOW);

        attempt.lock(GRADING, NOW.plusSeconds(90));

        assertThat(attempt.getStatus()).isEqualTo(AttemptStatus.LOCKED);
        assertThat(attempt.getSubmittedAt()).isEqualTo(NOW.plusSeconds(90));
        assertThat(attempt.getCorrectCount()).isEqualTo(1);
        assertThat(attempt.getScore()).isEqualTo(new BigDecimal("6.67"));
        expect(ExaminationErrorCode.ATTEMPT_LOCKED, () -> attempt.saveAnswer(2L, 1, NOW));
        expect(ExaminationErrorCode.ATTEMPT_LOCKED, () -> attempt.lock(GRADING, NOW));
    }

    /** Khóa bài đã quá hạn mà job chưa chốt: ghi nhận kết thúc lúc hạn chót, không phải lúc khóa. */
    @Test
    void lock_after_deadline_records_the_deadline() {
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);

        attempt.lock(GRADING, attempt.getDeadline().plusSeconds(20));

        assertThat(attempt.getSubmittedAt()).isEqualTo(attempt.getDeadline());
    }

    @Test
    void new_attempt_is_latest_and_only_a_finished_one_can_be_superseded() {
        Attempt attempt = Attempt.start(5L, 9L, 2, 45, SESSION_END, NOW);
        assertThat(attempt.getAttemptNumber()).isEqualTo(2);
        assertThat(attempt.isLatest()).isTrue();

        assertThatThrownBy(attempt::supersede).isInstanceOf(IllegalStateException.class);

        attempt.submit(GRADING, NOW);
        attempt.supersede();
        assertThat(attempt.isLatest()).isFalse();
        assertThatThrownBy(() -> Attempt.start(5L, 9L, 0, 45, SESSION_END, NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    /** MVP: chỉ khóa được bài đang làm, bài đã kết thúc giữ nguyên. */
    @Test
    void finished_attempts_cannot_be_locked() {
        Attempt submitted = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);
        submitted.submit(GRADING, NOW);
        Attempt expired = Attempt.start(5L, 10L, 1, 45, SESSION_END, NOW);
        expired.expire(GRADING, expired.getDeadline());

        expect(ExaminationErrorCode.ATTEMPT_ALREADY_SUBMITTED, () -> submitted.lock(GRADING, NOW));
        expect(ExaminationErrorCode.ATTEMPT_EXPIRED, () -> expired.lock(GRADING, NOW));
    }

    @Test
    void grading_rounds_half_up_to_2_decimals() {
        Map<Long, Grading.AnswerKey> thirty = new java.util.HashMap<>();
        for (long id = 1; id <= 30; id++) {
            thirty.put(id, choice(0));
        }
        assertThat(new Grading(thirty, 10).score(correctAnswers(7))).isEqualTo(new BigDecimal("2.33"));
        assertThat(new Grading(Map.of(1L, choice(0), 2L, choice(0), 3L, choice(0)), 10).score(correctAnswers(2)))
                .isEqualTo(new BigDecimal("6.67"));
        assertThat(new Grading(Map.of(1L, choice(0)), 100).score(correctAnswers(1))).isEqualTo(new BigDecimal("100.00"));
        assertThat(new Grading(Map.of(1L, choice(0)), 10).score(List.of())).isEqualTo(new BigDecimal("0.00"));
    }

    /** Câu 1..count trả lời đúng (lựa chọn 0). */
    private static List<Answer> correctAnswers(int count) {
        return java.util.stream.LongStream.rangeClosed(1, count)
                .mapToObj(id -> Answer.choice(id, 0, NOW))
                .toList();
    }

    /** ADR-0025: câu trả lời ngắn đúng khi khớp một đáp án chấp nhận được sau khi chuẩn hóa. */
    @Test
    void short_answers_are_graded_by_normalized_match() {
        Grading grading = new Grading(Map.of(
                1L, choice(0),
                2L, Grading.AnswerKey.text(List.of("Hà Nội", "Thủ đô Hà Nội")),
                3L, Grading.AnswerKey.text(List.of("0.5")),
                4L, Grading.AnswerKey.text(List.of("Huế"))), 10);
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);
        attempt.saveAnswer(1L, 0, NOW);
        attempt.saveTextAnswer(2L, "  hà   nội. ", NOW);
        attempt.saveTextAnswer(3L, "0,50", NOW);
        attempt.saveTextAnswer(4L, "Hue", NOW);

        attempt.submit(grading, NOW.plusSeconds(60));

        assertThat(attempt.getCorrectCount()).isEqualTo(3);
        assertThat(attempt.getScore()).isEqualByComparingTo(new BigDecimal("7.50"));
    }

    /** ADR-0033: câu nhiều đáp án chỉ đúng khi chọn đúng hết, không thiếu không thừa. */
    @Test
    void multiple_choice_is_correct_only_when_all_correct_options_are_chosen() {
        Grading grading = new Grading(Map.of(
                1L, Grading.AnswerKey.choices(List.of(0, 2)),
                2L, Grading.AnswerKey.choices(List.of(0, 2)),
                3L, Grading.AnswerKey.choices(List.of(0, 2)),
                4L, Grading.AnswerKey.choices(List.of(0, 2))), 10);
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);
        attempt.saveMultipleAnswer(1L, List.of(2, 0), 4, NOW);
        attempt.saveMultipleAnswer(2L, List.of(0), 4, NOW);
        attempt.saveMultipleAnswer(3L, List.of(0, 1, 2), 4, NOW);
        attempt.saveAnswer(4L, 0, NOW);

        attempt.submit(grading, NOW.plusSeconds(60));

        assertThat(attempt.getCorrectCount()).isEqualTo(1);
        assertThat(attempt.getScore()).isEqualByComparingTo(new BigDecimal("2.50"));
    }

    @Test
    void empty_selection_removes_the_multiple_choice_answer() {
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);
        attempt.saveMultipleAnswer(1L, List.of(1, 0, 1), 3, NOW);
        assertThat(attempt.answerTo(1L)).hasValueSatisfying(a -> assertThat(a.getSelectedOptions()).containsExactly(0, 1));

        attempt.saveMultipleAnswer(1L, List.of(), 3, NOW.plusSeconds(5));

        assertThat(attempt.answeredCount()).isZero();
        assertThatThrownBy(() -> attempt.saveMultipleAnswer(2L, List.of(3), 3, NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void answer_of_the_wrong_kind_is_wrong() {
        Grading grading = new Grading(Map.of(1L, choice(0), 2L, Grading.AnswerKey.text(List.of("0"))), 10);
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);
        attempt.saveTextAnswer(1L, "0", NOW);
        attempt.saveAnswer(2L, 0, NOW);

        attempt.submit(grading, NOW.plusSeconds(60));

        assertThat(attempt.getCorrectCount()).isZero();
    }

    @Test
    void blank_text_removes_the_answer() {
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);
        attempt.saveTextAnswer(1L, "Hà Nội", NOW);
        attempt.saveTextAnswer(1L, "Huế", NOW.plusSeconds(5));
        assertThat(attempt.answerTo(1L)).hasValueSatisfying(a -> assertThat(a.getTextAnswer()).isEqualTo("Huế"));

        attempt.saveTextAnswer(1L, " ", NOW.plusSeconds(10));
        attempt.saveTextAnswer(2L, "", NOW.plusSeconds(10));

        assertThat(attempt.answeredCount()).isZero();
    }

    @Test
    void text_answer_is_limited_to_200_characters() {
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);

        assertThatThrownBy(() -> attempt.saveTextAnswer(1L, "x".repeat(201), NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    private static void expect(ExaminationErrorCode code, Executable action) {
        assertThatThrownBy(action::execute)
                .isInstanceOf(BusinessException.class)
                .satisfies(e -> assertThat(((BusinessException) e).getErrorCode()).isEqualTo(code));
    }

    /** ADR-0027: câu đã hủy tính đúng cho mọi bài, kể cả bài bỏ trống câu đó. */
    @Test
    void voided_question_counts_as_correct_even_when_blank() {
        Grading grading = new Grading(Map.of(1L, choice(0), 2L, choice(1).asVoided()), 10);
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);
        attempt.saveAnswer(1L, 0, NOW);

        attempt.submit(grading, NOW.plusSeconds(60));

        assertThat(attempt.getCorrectCount()).isEqualTo(2);
        assertThat(attempt.getScore()).isEqualByComparingTo(new BigDecimal("10.00"));
    }

    /** ADR-0027: chấm lại theo đáp án mới, giữ nguyên trạng thái và lúc kết thúc. */
    @Test
    void regrade_recomputes_score_and_keeps_status_and_end_time() {
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);
        attempt.saveAnswer(1L, 1, NOW);
        attempt.saveAnswer(2L, 1, NOW);
        attempt.saveAnswer(3L, 0, NOW);
        attempt.submit(GRADING, NOW.plusSeconds(60));
        assertThat(attempt.getCorrectCount()).isEqualTo(2);

        attempt.regrade(new Grading(Map.of(1L, choice(1), 2L, choice(1), 3L, choice(0)), 20));

        assertThat(attempt.getCorrectCount()).isEqualTo(3);
        assertThat(attempt.getScore()).isEqualByComparingTo(new BigDecimal("20.00"));
        assertThat(attempt.getStatus()).isEqualTo(AttemptStatus.SUBMITTED);
        assertThat(attempt.getSubmittedAt()).isEqualTo(NOW.plusSeconds(60));
    }

    @Test
    void attempt_in_progress_is_not_regraded() {
        Attempt attempt = Attempt.start(5L, 9L, 1, 45, SESSION_END, NOW);

        assertThatThrownBy(() -> attempt.regrade(GRADING)).isInstanceOf(IllegalStateException.class);
    }
}
