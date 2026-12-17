package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Unit test cho luật trong entity {@link Exam}: thông tin đề, thay danh sách câu, câu trùng, lưu
 * trữ. Không cần Spring hay database.
 */
class ExamTest {

    private static final Long TEACHER = 7L;
    private static final Long FOLDER = 3L;
    private static final Instant NOW = Instant.parse("2026-11-17T08:00:00Z");
    private static final Instant LATER = NOW.plusSeconds(60);

    @Test
    void create_keeps_info_trims_title_and_starts_empty() {
        Exam exam = Exam.create(TEACHER, FOLDER, "  Kiểm tra 15 phút  ", 15, NOW);

        assertThat(exam.getTitle()).isEqualTo("Kiểm tra 15 phút");
        assertThat(exam.getDurationMinutes()).isEqualTo(15);
        assertThat(exam.getCreatedAt()).isEqualTo(NOW);
        assertThat(exam.getUpdatedAt()).isEqualTo(NOW);
        assertThat(exam.questionCount()).isZero();
        assertThat(exam.isArchived()).isFalse();
        assertThat(exam.isOwnedBy(TEACHER)).isTrue();
        assertThat(exam.isOwnedBy(8L)).isFalse();
    }

    @Test
    void title_and_duration_must_be_valid() {
        assertThatThrownBy(() -> Exam.create(TEACHER, FOLDER, " ", 15, NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Exam.create(TEACHER, FOLDER, "x".repeat(Exam.MAX_TITLE_LENGTH + 1), 15, NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Exam.create(TEACHER, FOLDER, "Đề", 0, NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Exam.create(TEACHER, FOLDER, "Đề", Exam.MAX_DURATION_MINUTES + 1, NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void update_changes_info_and_keeps_created_at() {
        Exam exam = Exam.create(TEACHER, FOLDER, "Đề cũ", 15, NOW);

        exam.update("Đề mới", 45, LATER);

        assertThat(exam.getTitle()).isEqualTo("Đề mới");
        assertThat(exam.getDurationMinutes()).isEqualTo(45);
        assertThat(exam.getCreatedAt()).isEqualTo(NOW);
        assertThat(exam.getUpdatedAt()).isEqualTo(LATER);
    }

    @Test
    void replace_questions_numbers_positions_from_1_in_given_order() {
        Exam exam = Exam.create(TEACHER, FOLDER, "Đề", 15, NOW);

        exam.replaceQuestionIds(List.of(30L, 10L, 20L), LATER);

        assertThat(exam.getQuestions()).extracting(ExamQuestion::getPosition).containsExactly(1, 2, 3);
        assertThat(exam.getQuestions()).extracting(ExamQuestion::getQuestionId).containsExactly(30L, 10L, 20L);
        assertThat(exam.questionCount()).isEqualTo(3);
        assertThat(exam.getUpdatedAt()).isEqualTo(LATER);
    }

    @Test
    void replace_questions_overwrites_previous_list() {
        Exam exam = Exam.create(TEACHER, FOLDER, "Đề", 15, NOW);
        exam.replaceQuestionIds(List.of(1L, 2L), NOW);

        exam.replaceQuestionIds(List.of(2L), LATER);

        assertThat(exam.getQuestions()).singleElement().satisfies(question -> {
            assertThat(question.getQuestionId()).isEqualTo(2L);
            assertThat(question.getPosition()).isEqualTo(1);
        });

        exam.replaceQuestionIds(List.of(), LATER);
        assertThat(exam.questionCount()).isZero();
    }

    /*
     * Các test dưới đây kiểm tra replaceQuestions giữ lại đúng đối tượng ExamQuestion cũ cho câu vẫn còn
     * trong đề. Đối tượng cũ được giữ thì Hibernate không xóa rồi chèn lại dòng đó, chỉ UPDATE nếu vị trí
     * đổi; đối tượng mới thì INSERT; đối tượng bị gỡ thì DELETE.
     */

    @Test
    void adding_a_question_at_the_end_keeps_existing_rows() {
        Exam exam = Exam.create(TEACHER, FOLDER, "Đề", 15, NOW);
        exam.replaceQuestionIds(List.of(1L, 2L), NOW);
        List<ExamQuestion> before = exam.getQuestions();

        exam.replaceQuestionIds(List.of(1L, 2L, 3L), LATER);

        List<ExamQuestion> after = exam.getQuestions();
        assertThat(after).extracting(ExamQuestion::getQuestionId).containsExactly(1L, 2L, 3L);
        assertThat(after).extracting(ExamQuestion::getPosition).containsExactly(1, 2, 3);
        assertThat(after.get(0)).isSameAs(before.get(0));
        assertThat(after.get(1)).isSameAs(before.get(1));
        assertThat(after.get(2)).isNotIn(before);
    }

    @Test
    void removing_a_question_shifts_later_questions_up() {
        Exam exam = Exam.create(TEACHER, FOLDER, "Đề", 15, NOW);
        exam.replaceQuestionIds(List.of(1L, 2L, 3L), NOW);
        List<ExamQuestion> before = exam.getQuestions();

        exam.replaceQuestionIds(List.of(2L, 3L), LATER);

        List<ExamQuestion> after = exam.getQuestions();
        assertThat(after).extracting(ExamQuestion::getQuestionId).containsExactly(2L, 3L);
        assertThat(after).extracting(ExamQuestion::getPosition).containsExactly(1, 2);
        assertThat(after.get(0)).isSameAs(before.get(1));
        assertThat(after.get(1)).isSameAs(before.get(2));
        assertThat(after).doesNotContain(before.get(0));
    }

    @Test
    void swapping_two_questions_only_changes_their_positions() {
        Exam exam = Exam.create(TEACHER, FOLDER, "Đề", 15, NOW);
        exam.replaceQuestionIds(List.of(1L, 2L, 3L), NOW);
        List<ExamQuestion> before = exam.getQuestions();

        exam.replaceQuestionIds(List.of(3L, 2L, 1L), LATER);

        List<ExamQuestion> after = exam.getQuestions();
        assertThat(after).extracting(ExamQuestion::getQuestionId).containsExactly(3L, 2L, 1L);
        assertThat(after).extracting(ExamQuestion::getPosition).containsExactly(1, 2, 3);
        assertThat(after).containsExactly(before.get(2), before.get(1), before.get(0));
    }

    @Test
    void removing_adding_and_reordering_at_once() {
        Exam exam = Exam.create(TEACHER, FOLDER, "Đề", 15, NOW);
        exam.replaceQuestionIds(List.of(1L, 2L, 3L), NOW);
        List<ExamQuestion> before = exam.getQuestions();

        exam.replaceQuestionIds(List.of(1L, 3L, 4L), LATER);

        List<ExamQuestion> after = exam.getQuestions();
        assertThat(after).extracting(ExamQuestion::getQuestionId).containsExactly(1L, 3L, 4L);
        assertThat(after).extracting(ExamQuestion::getPosition).containsExactly(1, 2, 3);
        assertThat(after.get(0)).isSameAs(before.get(0));
        assertThat(after.get(1)).isSameAs(before.get(2));
        assertThat(after.get(2)).isNotIn(before);
        assertThat(exam.questionCount()).isEqualTo(3);
    }

    /** ADR-0034: câu mới nhận trọng số được gửi; câu vẫn còn giữ dòng cũ và đổi trọng số. */
    @Test
    void weights_are_kept_and_updated_on_existing_rows() {
        Exam exam = Exam.create(TEACHER, FOLDER, "Đề", 15, NOW);
        exam.replaceQuestionIds(List.of(1L, 2L), NOW);
        assertThat(exam.getQuestions()).extracting(ExamQuestion::getWeight).containsExactly(1, 1);
        ExamQuestion first = exam.getQuestions().getFirst();

        exam.replaceQuestions(List.of(new Exam.QuestionEntry(1L, 4), new Exam.QuestionEntry(3L, 2)), LATER);

        assertThat(exam.getQuestions()).extracting(ExamQuestion::getQuestionId).containsExactly(1L, 3L);
        assertThat(exam.getQuestions()).extracting(ExamQuestion::getWeight).containsExactly(4, 2);
        assertThat(exam.getQuestions().getFirst()).isSameAs(first);
    }

    @Test
    void weight_must_be_between_1_and_100_and_exam_stays_unchanged() {
        Exam exam = Exam.create(TEACHER, FOLDER, "Đề", 15, NOW);
        exam.replaceQuestionIds(List.of(1L), NOW);

        assertThatThrownBy(() -> exam.replaceQuestions(List.of(new Exam.QuestionEntry(1L, 0)), LATER))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> exam.replaceQuestions(List.of(new Exam.QuestionEntry(1L, 101)), LATER))
                .isInstanceOf(IllegalArgumentException.class);

        assertThat(exam.getQuestions()).extracting(ExamQuestion::getWeight).containsExactly(1);
        assertThat(exam.getUpdatedAt()).isEqualTo(NOW);
    }

    @Test
    void duplicate_question_is_rejected_and_exam_stays_unchanged() {
        Exam exam = Exam.create(TEACHER, FOLDER, "Đề", 15, NOW);
        exam.replaceQuestionIds(List.of(1L), NOW);

        assertThatThrownBy(() -> exam.replaceQuestionIds(List.of(2L, 2L), LATER))
                .isInstanceOf(IllegalArgumentException.class);

        assertThat(exam.getQuestions()).extracting(ExamQuestion::getQuestionId).containsExactly(1L);
        assertThat(exam.getUpdatedAt()).isEqualTo(NOW);
    }

    @Test
    void number_of_questions_is_limited() {
        Exam exam = Exam.create(TEACHER, FOLDER, "Đề", 15, NOW);
        List<Long> tooMany = new ArrayList<>();
        for (long id = 1; id <= Exam.MAX_QUESTIONS + 1; id++) {
            tooMany.add(id);
        }

        assertThatThrownBy(() -> exam.replaceQuestionIds(tooMany, LATER))
                .isInstanceOf(IllegalArgumentException.class);
        exam.replaceQuestionIds(tooMany.subList(0, Exam.MAX_QUESTIONS), LATER);
        assertThat(exam.questionCount()).isEqualTo(Exam.MAX_QUESTIONS);
    }

    @Test
    void questions_cannot_be_changed_from_outside() {
        Exam exam = Exam.create(TEACHER, FOLDER, "Đề", 15, NOW);

        assertThatThrownBy(() -> exam.getQuestions().add(new ExamQuestion(1, 1L, 1)))
                .isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    void archived_exam_cannot_be_changed_or_archived_again() {
        Exam exam = Exam.create(TEACHER, FOLDER, "Đề", 15, NOW);

        exam.archive(LATER);

        assertThat(exam.isArchived()).isTrue();
        assertThat(exam.getArchivedAt()).isEqualTo(LATER);
        assertThatThrownBy(() -> exam.update("Đề mới", 30, LATER)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> exam.replaceQuestionIds(List.of(), LATER)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> exam.archive(LATER)).isInstanceOf(IllegalStateException.class);
    }
}
