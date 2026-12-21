package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;
import vn.exampractice.examdesign.dto.QuestionType;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Unit test cho luật trong entity {@link Question}: số lựa chọn, vị trí đáp án đúng, lưu trữ.
 * Không cần Spring hay database.
 */
class QuestionTest {

    private static final Long TEACHER = 7L;
    private static final Instant NOW = Instant.parse("2026-11-17T08:00:00Z");
    private static final Instant LATER = NOW.plusSeconds(60);
    private static final List<String> OPTIONS = List.of("Hà Nội", "Huế", "Đà Nẵng");

    @Test
    void create_keeps_data_and_trims_text() {
        Question question = Question.create(TEACHER, "  Thủ đô của Việt Nam?  ",
                List.of(" Hà Nội ", "Huế"), 0, NOW);

        assertThat(question.getTeacherId()).isEqualTo(TEACHER);
        assertThat(question.getContent()).isEqualTo("Thủ đô của Việt Nam?");
        assertThat(question.getOptions()).containsExactly("Hà Nội", "Huế");
        assertThat(question.getCorrectOption()).isZero();
        assertThat(question.getCreatedAt()).isEqualTo(NOW);
        assertThat(question.getUpdatedAt()).isEqualTo(NOW);
        assertThat(question.isArchived()).isFalse();
        assertThat(question.isOwnedBy(TEACHER)).isTrue();
        assertThat(question.isOwnedBy(8L)).isFalse();
    }

    /** ADR-0025. */
    @Test
    void short_answer_keeps_distinct_accepted_answers_without_options() {
        Question question = Question.createShortAnswer(TEACHER, " Thủ đô của Việt Nam? ",
                List.of(" Hà Nội ", "hà  nội", "Ha Noi", "Hà Nội."), NOW);

        assertThat(question.getType()).isEqualTo(QuestionType.SHORT_ANSWER);
        assertThat(question.getContent()).isEqualTo("Thủ đô của Việt Nam?");
        assertThat(question.getAcceptedAnswers()).containsExactly("Hà Nội", "Ha Noi");
        assertThat(question.getOptions()).isEmpty();
        assertThat(question.getCorrectOption()).isNull();
    }

    @Test
    void short_answer_needs_1_to_10_answers_of_real_text() {
        assertThatThrownBy(() -> Question.createShortAnswer(TEACHER, "Câu", List.of(), NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Question.createShortAnswer(TEACHER, "Câu", List.of("..."), NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Question.createShortAnswer(TEACHER, "Câu", List.of("x".repeat(201)), NOW))
                .isInstanceOf(IllegalArgumentException.class);
        List<String> eleven = java.util.stream.IntStream.rangeClosed(1, 11).mapToObj(String::valueOf).toList();
        assertThatThrownBy(() -> Question.createShortAnswer(TEACHER, "Câu", eleven, NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    /** ADR-0033: vị trí đúng được bỏ trùng và sắp xếp. */
    @Test
    void multiple_choice_keeps_sorted_distinct_correct_options() {
        Question question = Question.createMultipleChoice(TEACHER, " Thành phố trực thuộc trung ương? ", OPTIONS,
                List.of(2, 0, 2), NOW);

        assertThat(question.getType()).isEqualTo(QuestionType.MULTIPLE_CHOICE);
        assertThat(question.getCorrectOptions()).containsExactly(0, 2);
        assertThat(question.getCorrectOption()).isNull();
        assertThat(question.getAcceptedAnswers()).isNull();
    }

    @Test
    void multiple_choice_needs_at_least_one_correct_option_inside_options() {
        assertThatThrownBy(() -> Question.createMultipleChoice(TEACHER, "Câu", OPTIONS, List.of(), NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Question.createMultipleChoice(TEACHER, "Câu", OPTIONS, List.of(0, 3), NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Question.createMultipleChoice(TEACHER, "Câu", OPTIONS, List.of(-1), NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void switching_from_multiple_choice_clears_correct_options() {
        Question question = Question.createMultipleChoice(TEACHER, "Câu", OPTIONS, List.of(0, 1), NOW);

        question.update("Câu", OPTIONS, 1, LATER);

        assertThat(question.getType()).isEqualTo(QuestionType.SINGLE_CHOICE);
        assertThat(question.getCorrectOptions()).isNull();

        question.updateMultipleChoice("Câu", OPTIONS, List.of(1, 2), LATER);
        assertThat(question.getCorrectOption()).isNull();
        assertThat(question.getCorrectOptions()).containsExactly(1, 2);
    }

    /** ADR-0034: câu đúng sai có đoạn dẫn, đúng 4 ý và đúng sai của từng ý. */
    @Test
    void true_false_keeps_four_statements_and_their_flags() {
        Question question = Question.createTrueFalse(TEACHER, " Cho hàm số y = x^3 - 3x. ",
                List.of(" Ý a ", "Ý b", "Ý c", "Ý d"), List.of(true, false, true, true), NOW);

        assertThat(question.getType()).isEqualTo(QuestionType.TRUE_FALSE);
        assertThat(question.getContent()).isEqualTo("Cho hàm số y = x^3 - 3x.");
        assertThat(question.getOptions()).containsExactly("Ý a", "Ý b", "Ý c", "Ý d");
        assertThat(question.getCorrectFlags()).containsExactly(true, false, true, true);
        assertThat(question.getCorrectOption()).isNull();
        assertThat(question.getCorrectOptions()).isNull();
        assertThat(question.getAcceptedAnswers()).isNull();
    }

    @Test
    void true_false_needs_exactly_four_statements_each_true_or_false() {
        List<String> three = List.of("a", "b", "c");
        List<String> four = List.of("a", "b", "c", "d");
        assertThatThrownBy(() -> Question.createTrueFalse(TEACHER, "Câu", three, List.of(true, true, true), NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Question.createTrueFalse(TEACHER, "Câu", four, List.of(true, true, true), NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Question.createTrueFalse(TEACHER, "Câu", four,
                java.util.Arrays.asList(true, null, true, false), NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void switching_from_true_false_clears_correct_flags() {
        Question question = Question.createTrueFalse(TEACHER, "Câu", List.of("a", "b", "c", "d"),
                List.of(true, false, false, true), NOW);

        question.update("Câu", OPTIONS, 1, LATER);

        assertThat(question.getType()).isEqualTo(QuestionType.SINGLE_CHOICE);
        assertThat(question.getCorrectFlags()).isNull();

        question.updateTrueFalse("Câu", List.of("a", "b", "c", "d"), List.of(false, false, false, true), LATER);
        assertThat(question.getCorrectOption()).isNull();
        assertThat(question.getCorrectFlags()).containsExactly(false, false, false, true);
    }

    @Test
    void update_can_switch_question_type() {
        Question question = Question.create(TEACHER, "Câu", OPTIONS, 1, NOW);

        question.updateShortAnswer("Câu", List.of("Huế"), LATER);
        assertThat(question.getType()).isEqualTo(QuestionType.SHORT_ANSWER);
        assertThat(question.getCorrectOption()).isNull();

        question.update("Câu", OPTIONS, 2, LATER);
        assertThat(question.getType()).isEqualTo(QuestionType.SINGLE_CHOICE);
        assertThat(question.getCorrectOption()).isEqualTo(2);
        assertThat(question.getAcceptedAnswers()).isNull();
    }

    @Test
    void options_cannot_be_changed_from_outside() {
        Question question = Question.create(TEACHER, "Câu hỏi", OPTIONS, 0, NOW);

        assertThatThrownBy(() -> question.getOptions().add("Cần Thơ"))
                .isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    void number_of_options_must_be_between_2_and_6() {
        assertThatThrownBy(() -> Question.create(TEACHER, "Câu hỏi", List.of("A"), 0, NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Question.create(TEACHER, "Câu hỏi",
                List.of("A", "B", "C", "D", "E", "F", "G"), 0, NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(Question.create(TEACHER, "Câu hỏi", List.of("A", "B", "C", "D", "E", "F"), 5, NOW)
                .getOptions()).hasSize(6);
    }

    @Test
    void correct_option_must_point_to_an_existing_option() {
        assertThatThrownBy(() -> Question.create(TEACHER, "Câu hỏi", OPTIONS, 3, NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Question.create(TEACHER, "Câu hỏi", OPTIONS, -1, NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void content_and_options_must_not_be_blank() {
        assertThatThrownBy(() -> Question.create(TEACHER, " ", OPTIONS, 0, NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Question.create(TEACHER, "Câu hỏi", List.of("A", " "), 0, NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void option_with_image_may_have_no_text() {
        List<String> images = java.util.Arrays.asList("a.png", null, " ");

        Question question = Question.create(TEACHER, "Đồ thị nào?", List.of(" ", "Huế", "Đà Nẵng"), images, 0, NOW);

        assertThat(question.getOptions()).containsExactly("", "Huế", "Đà Nẵng");
        assertThat(question.getOptionImageKeys()).containsExactly("a.png", null, null);
    }

    @Test
    void option_images_must_match_options_and_blank_option_needs_image() {
        assertThatThrownBy(() -> Question.create(TEACHER, "Câu", OPTIONS, List.of("a.png"), 0, NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Question.create(TEACHER, "Câu", List.of("", "B"),
                java.util.Arrays.asList(null, "b.png"), 0, NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void no_option_image_is_stored_as_null_and_short_answer_drops_images() {
        Question question = Question.create(TEACHER, "Câu", OPTIONS, java.util.Arrays.asList(null, null, null), 0, NOW);
        assertThat(question.getOptionImageKeys()).isNull();

        question.update("Câu", OPTIONS, java.util.Arrays.asList(null, "b.png", null), 0, LATER);
        assertThat(question.getOptionImageKeys()).containsExactly(null, "b.png", null);

        question.updateShortAnswer("Câu", List.of("4"), LATER);
        assertThat(question.getOptionImageKeys()).isNull();
    }

    @Test
    void update_replaces_content_and_keeps_created_at() {
        Question question = Question.create(TEACHER, "Câu cũ", OPTIONS, 0, NOW);

        question.update("Câu mới", List.of("Đúng", "Sai"), 1, LATER);

        assertThat(question.getContent()).isEqualTo("Câu mới");
        assertThat(question.getOptions()).containsExactly("Đúng", "Sai");
        assertThat(question.getCorrectOption()).isEqualTo(1);
        assertThat(question.getCreatedAt()).isEqualTo(NOW);
        assertThat(question.getUpdatedAt()).isEqualTo(LATER);
    }

    @Test
    void invalid_update_leaves_question_unchanged() {
        Question question = Question.create(TEACHER, "Câu cũ", OPTIONS, 0, NOW);

        assertThatThrownBy(() -> question.update("Câu mới", List.of("A", "B"), 5, LATER))
                .isInstanceOf(IllegalArgumentException.class);

        assertThat(question.getContent()).isEqualTo("Câu cũ");
        assertThat(question.getOptions()).isEqualTo(OPTIONS);
        assertThat(question.getUpdatedAt()).isEqualTo(NOW);
    }

    @Test
    void archived_question_cannot_be_updated_or_archived_again() {
        Question question = Question.create(TEACHER, "Câu hỏi", OPTIONS, 0, NOW);

        question.archive(LATER);

        assertThat(question.isArchived()).isTrue();
        assertThat(question.getArchivedAt()).isEqualTo(LATER);
        assertThatThrownBy(() -> question.update("Câu mới", OPTIONS, 0, LATER))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> question.archive(LATER))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void explanation_is_trimmed_nullable_and_limited_to_4000_characters() {
        Question question = Question.create(TEACHER, "Câu hỏi", OPTIONS, 0, NOW);
        assertThat(question.getExplanation()).isNull();

        question.changeExplanation("  Áp dụng công thức $x^2$.  ", LATER);
        assertThat(question.getExplanation()).isEqualTo("Áp dụng công thức $x^2$.");

        question.changeExplanation("   ", LATER);
        assertThat(question.getExplanation()).isNull();

        assertThatThrownBy(() -> question.changeExplanation("x".repeat(4001), LATER))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
