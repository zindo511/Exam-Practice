package vn.exampractice.examination.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Unit test cho vòng đời của {@link ExamSession} theo state-machines.md mục 1. Không cần Spring hay
 * database.
 */
class ExamSessionTest {

    private static final Instant NOW = Instant.parse("2026-11-18T08:00:00Z");
    private static final Instant START = NOW.plus(Duration.ofHours(1));
    private static final Instant END = NOW.plus(Duration.ofHours(3));
    private static final List<ExamSession.SnapshotQuestion> SNAPSHOT = List.of(
            new ExamSession.SnapshotQuestion(1, 9L, QuestionType.SINGLE_CHOICE, "Thủ đô Pháp?", List.of("Paris", "Lyon"), 0, null,
                    "0123456789abcdef0123456789abcdef.svg"),
            new ExamSession.SnapshotQuestion(2, 2L, QuestionType.SINGLE_CHOICE, "2 + 2 = ?", List.of("3", "4", "5"), 1, null, null));

    @Test
    void schedule_creates_scheduled_session_open_for_joining() {
        ExamSession session = scheduled();

        assertThat(session.getStatus()).isEqualTo(SessionStatus.SCHEDULED);
        assertThat(session.isJoinOpen()).isTrue();
        assertThat(session.getTitle()).isEqualTo("Kiểm tra");
        assertThat(session.getAccessCode()).isEqualTo("ABC123");
        assertThat(session.getDurationMinutes()).isNull();
        assertThat(session.getQuestions()).isEmpty();
        assertThat(session.getCreatedAt()).isEqualTo(NOW);
    }

    @Test
    void schedule_requires_start_before_end_and_end_in_future() {
        assertThatThrownBy(() -> ExamSession.schedule(1L, 5L, "Kiểm tra", END, START, ResultVisibility.SCORE, true, 10, "ABC123", NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> ExamSession.schedule(1L, 5L, "Kiểm tra", NOW.minusSeconds(120),
                NOW.minusSeconds(60), ResultVisibility.SCORE, true, 10, "ABC123", NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> ExamSession.schedule(1L, 5L, "Kiểm tra", START, END, ResultVisibility.SCORE, true, 10, "ABC", NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void schedule_keeps_result_settings_and_limits_max_score_to_1_100() {
        ExamSession session = ExamSession.schedule(1L, 5L, "Kiểm tra", START, END, ResultVisibility.HIDDEN, true, 20,
                "ABC123", NOW);
        assertThat(session.getResultVisibility()).isEqualTo(ResultVisibility.HIDDEN);
        assertThat(session.isProctored()).isTrue();
        assertThat(session.getMaxScore()).isEqualTo(20);

        for (int invalid : new int[] {0, 101}) {
            assertThatThrownBy(() -> ExamSession.schedule(1L, 5L, "Kiểm tra", START, END, ResultVisibility.SCORE, true,
                    invalid, "ABC123", NOW))
                    .as("maxScore %d", invalid)
                    .isInstanceOf(IllegalArgumentException.class);
        }
    }

    /** Giáo viên đổi được cài đặt xem kết quả ở mọi trạng thái, kể cả sau khi kỳ thi đóng. */
    @Test
    void result_visibility_can_change_in_any_state() {
        ExamSession session = scheduled();
        session.open(SNAPSHOT, 45, NOW);
        session.close(NOW.plusSeconds(60));

        session.changeResultVisibility(ResultVisibility.SCORE_AND_ANSWERS);

        assertThat(session.getResultVisibility()).isEqualTo(ResultVisibility.SCORE_AND_ANSWERS);
    }

    /** Giáo viên bật, tắt giám sát được cả khi kỳ thi đang mở (ADR-0022). */
    @Test
    void proctored_can_change_while_open() {
        ExamSession session = scheduled();
        session.open(SNAPSHOT, 45, NOW);

        session.changeProctored(false);
        assertThat(session.isProctored()).isFalse();

        session.changeProctored(true);
        assertThat(session.isProctored()).isTrue();
    }

    @Test
    void shuffle_defaults_to_false_and_can_change_independently() {
        ExamSession session = scheduled();
        assertThat(session.isShuffleQuestions()).isFalse();
        assertThat(session.isShuffleOptions()).isFalse();

        session.changeShuffle(true, false);
        assertThat(session.isShuffleQuestions()).isTrue();
        assertThat(session.isShuffleOptions()).isFalse();

        session.open(SNAPSHOT, 45, NOW);
        session.changeShuffle(false, true);
        assertThat(session.isShuffleQuestions()).isFalse();
        assertThat(session.isShuffleOptions()).isTrue();
    }

    @Test
    void open_copies_snapshot_and_duration() {
        ExamSession session = scheduled();

        session.open(SNAPSHOT, 45, NOW);

        assertThat(session.getStatus()).isEqualTo(SessionStatus.OPEN);
        assertThat(session.getOpenedAt()).isEqualTo(NOW);
        assertThat(session.getDurationMinutes()).isEqualTo(45);
        assertThat(session.getQuestions()).extracting(SessionQuestion::getSourceQuestionId).containsExactly(9L, 2L);
        assertThat(session.getQuestions().get(1).getCorrectOption()).isEqualTo(1);
        assertThat(session.getQuestions()).extracting(SessionQuestion::getImageKey)
                .containsExactly("0123456789abcdef0123456789abcdef.svg", null);
    }

    /** Giáo viên được mở sớm trước giờ bắt đầu, chỉ cần chưa quá giờ đóng. */
    /** ADR-0025: câu trả lời ngắn chụp đáp án chấp nhận được, không có lựa chọn. */
    @Test
    void snapshot_of_short_answer_question_grades_by_accepted_answers() {
        SessionQuestion question = new SessionQuestion(new ExamSession.SnapshotQuestion(1, 9L,
                QuestionType.SHORT_ANSWER, "Thủ đô?", List.of(), null, List.of("Hà Nội"), null));

        assertThat(question.isShortAnswer()).isTrue();
        assertThat(question.getOptions()).isEmpty();
        assertThat(question.getCorrectOption()).isNull();
        assertThat(question.answerKey()).isEqualTo(Grading.AnswerKey.text(List.of("Hà Nội")));
        assertThatThrownBy(() -> new SessionQuestion(new ExamSession.SnapshotQuestion(1, 9L,
                QuestionType.SHORT_ANSWER, "Thủ đô?", List.of(), null, List.of(), null)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void open_is_allowed_before_start_but_not_after_end() {
        ExamSession early = scheduled();
        early.open(SNAPSHOT, 45, START.minusSeconds(3000));
        assertThat(early.getStatus()).isEqualTo(SessionStatus.OPEN);

        ExamSession late = scheduled();
        expectInvalidState(() -> late.open(SNAPSHOT, 45, END));
        assertThat(late.getStatus()).isEqualTo(SessionStatus.SCHEDULED);
    }

    @Test
    void open_twice_is_invalid() {
        ExamSession session = scheduled();
        session.open(SNAPSHOT, 45, NOW);

        expectInvalidState(() -> session.open(SNAPSHOT, 45, NOW));
    }

    @Test
    void close_only_from_open() {
        ExamSession session = scheduled();
        expectInvalidState(() -> session.close(NOW));

        session.open(SNAPSHOT, 45, NOW);
        session.close(NOW.plusSeconds(60));

        assertThat(session.getStatus()).isEqualTo(SessionStatus.CLOSED);
        assertThat(session.isJoinOpen()).isFalse();
        assertThat(session.getClosedAt()).isEqualTo(NOW.plusSeconds(60));
        expectInvalidState(() -> session.close(NOW));
    }

    @Test
    void cancel_only_from_scheduled() {
        ExamSession session = scheduled();
        session.cancel();

        assertThat(session.getStatus()).isEqualTo(SessionStatus.CANCELLED);
        assertThat(session.isJoinOpen()).isFalse();
        expectInvalidState(session::cancel);

        ExamSession opened = scheduled();
        opened.open(SNAPSHOT, 45, NOW);
        expectInvalidState(opened::cancel);
    }

    @Test
    void join_can_be_locked_and_unlocked_while_scheduled_or_open() {
        ExamSession session = scheduled();
        session.lockJoin();
        assertThat(session.isJoinOpen()).isFalse();
        session.unlockJoin();
        assertThat(session.isJoinOpen()).isTrue();

        session.open(SNAPSHOT, 45, NOW);
        session.lockJoin();
        assertThat(session.isJoinOpen()).isFalse();
    }

    @Test
    void join_cannot_change_after_end() {
        ExamSession cancelled = scheduled();
        cancelled.cancel();

        expectInvalidState(cancelled::lockJoin);
        expectInvalidState(cancelled::unlockJoin);
        assertThat(cancelled.isJoinOpen()).isFalse();
    }

    @Test
    void accepts_join_only_while_not_ended_and_join_open() {
        ExamSession session = scheduled();
        assertThat(session.acceptsJoin()).isTrue();

        session.lockJoin();
        assertThat(session.acceptsJoin()).isFalse();
        session.unlockJoin();
        session.open(SNAPSHOT, 45, NOW);
        assertThat(session.acceptsJoin()).isTrue();

        session.close(NOW.plusSeconds(60));
        assertThat(session.acceptsJoin()).isFalse();
    }

    @Test
    void questions_cannot_be_changed_from_outside() {
        ExamSession session = scheduled();
        session.open(SNAPSHOT, 45, NOW);

        assertThatThrownBy(() -> session.getQuestions().clear())
                .isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    void job_opens_from_start_time_until_end_time() {
        ExamSession session = scheduled();

        assertThat(session.isDueToOpen(START.minusMillis(1))).isFalse();
        assertThat(session.isDueToOpen(START)).isTrue();
        assertThat(session.isDueToOpen(END.minusMillis(1))).isTrue();
        assertThat(session.isDueToOpen(END)).isFalse();

        session.open(SNAPSHOT, 45, START);
        assertThat(session.isDueToOpen(START)).as("đã mở").isFalse();
    }

    /** Job chờ hết ân hạn của bài làm sau giờ đóng, như khi chốt bài (ADR-0013). */
    @Test
    void job_closes_only_after_end_time_plus_grace() {
        ExamSession open = scheduled();
        open.open(SNAPSHOT, 45, START);
        Instant graceEnd = END.plus(Attempt.GRACE);

        assertThat(open.isDueToClose(graceEnd)).isFalse();
        assertThat(open.isDueToClose(graceEnd.plusMillis(1))).isTrue();
        assertThat(scheduled().isDueToClose(graceEnd.plusMillis(1))).as("chưa từng mở").isTrue();

        ExamSession cancelled = scheduled();
        cancelled.cancel();
        assertThat(cancelled.isDueToClose(graceEnd.plusMillis(1))).isFalse();
        open.close(END);
        assertThat(open.isDueToClose(graceEnd.plusMillis(1))).as("đã đóng").isFalse();
    }

    private static ExamSession scheduled() {
        return ExamSession.schedule(1L, 5L, "Kiểm tra", START, END, ResultVisibility.SCORE, true, 10, "ABC123", NOW);
    }

    private static void expectInvalidState(Executable action) {
        assertThatThrownBy(action::execute)
                .isInstanceOf(BusinessException.class)
                .satisfies(e -> assertThat(((BusinessException) e).getErrorCode())
                        .isEqualTo(ExaminationErrorCode.INVALID_SESSION_STATE));
    }

    @Test
    void new_session_allows_one_attempt_and_the_limit_can_be_changed_any_time() {
        ExamSession session = ExamSession.schedule(1L, 5L, "Kiểm tra", START, END, ResultVisibility.SCORE, true, 10,
                "ABC123", NOW);
        assertThat(session.getMaxAttempts()).isEqualTo(1);
        assertThat(session.allowsAnotherAttempt(0)).isTrue();
        assertThat(session.allowsAnotherAttempt(1)).isFalse();

        session.changeMaxAttempts(3);
        assertThat(session.allowsAnotherAttempt(2)).isTrue();
        assertThat(session.allowsAnotherAttempt(3)).isFalse();

        session.changeMaxAttempts(ExamSession.UNLIMITED_ATTEMPTS);
        assertThat(session.allowsAnotherAttempt(1000)).isTrue();

        for (int invalid : new int[] {-1, 101}) {
            assertThatThrownBy(() -> session.changeMaxAttempts(invalid)).isInstanceOf(IllegalArgumentException.class);
        }
    }

    /** ADR-0027: chỉ điều chỉnh câu khi kỳ thi đã có bản chụp đề và còn bài để chấm. */
    @Test
    void questions_can_be_adjusted_only_when_open_or_closed() {
        ExamSession scheduled = scheduled();
        expectInvalidState(() -> scheduled.adjustableQuestion(1L));

        ExamSession cancelled = scheduled();
        cancelled.cancel();
        expectInvalidState(() -> cancelled.adjustableQuestion(1L));
    }

    /** ADR-0027: đổi đáp án đúng trong phạm vi lựa chọn, hủy câu thì mọi đáp án đều đúng. */
    @Test
    void session_question_answer_key_can_change_and_question_can_be_voided() {
        ExamSession session = scheduled();
        session.open(SNAPSHOT, 45, NOW);
        SessionQuestion question = session.getQuestions().get(1);
        Instant later = NOW.plusSeconds(600);
        assertThat(question.isAdjusted()).isFalse();

        question.changeCorrectOption(2, later);

        assertThat(question.answerKey()).isEqualTo(Grading.AnswerKey.choice(2));
        assertThat(question.getAdjustedAt()).isEqualTo(later);
        assertThat(question.isAdjusted()).isTrue();
        assertThatThrownBy(() -> question.changeCorrectOption(3, later)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> question.changeAcceptedAnswers(List.of("4"), later))
                .isInstanceOf(IllegalStateException.class);

        question.changeVoided(true, later);

        assertThat(question.isVoided()).isTrue();
        assertThat(question.answerKey().matches(null)).isTrue();

        question.changeVoided(false, later);

        assertThat(question.answerKey()).isEqualTo(Grading.AnswerKey.choice(2));
        assertThat(question.isAdjusted()).isTrue();
    }

    @Test
    void session_question_is_no_longer_adjusted_after_reverting_to_original_key() {
        ExamSession session = scheduled();
        session.open(SNAPSHOT, 45, NOW);
        SessionQuestion question = session.getQuestions().get(1);
        Instant later = NOW.plusSeconds(600);

        question.changeVoided(true, later);
        assertThat(question.isAdjusted()).isTrue();
        question.changeVoided(false, later);
        assertThat(question.isAdjusted()).isFalse();

        question.changeCorrectOption(2, later);
        question.changeCorrectOption(1, later);
        assertThat(question.isAdjusted()).isFalse();
        assertThat(question.getAdjustedAt()).isEqualTo(later);
    }
}
