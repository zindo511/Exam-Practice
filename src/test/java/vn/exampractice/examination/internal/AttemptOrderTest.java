package vn.exampractice.examination.internal;

import java.lang.reflect.Field;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Unit test cho {@link AttemptOrder} và {@link AttemptResponse} khi bật đảo câu hỏi, đảo đáp án trắc nghiệm.
 */
class AttemptOrderTest {

    private static final Instant NOW = Instant.parse("2026-12-09T02:00:00Z");

    /** ADR-0033: câu nhiều đáp án cũng được đảo; đổi vị trí hiển thị sang vị trí gốc rồi ngược lại ra như cũ. */
    @Test
    void multiple_choice_options_round_trip_between_display_and_canonical() {
        SessionQuestion question = new SessionQuestion(new ExamSession.SnapshotQuestion(1, 10L,
                QuestionType.MULTIPLE_CHOICE, "Câu", List.of("A", "B", "C", "D", "E"), null, null, null, null,
                List.of(1, 3)));
        AttemptOrder order = new AttemptOrder(null, 2026L);

        List<Integer> canonical = order.toCanonicalOptions(question, List.of(4, 0));

        assertThat(order.toDisplayOptions(question, canonical)).containsExactly(0, 4);
        assertThat(order.orderOptions(question)).containsExactlyInAnyOrder("A", "B", "C", "D", "E");
    }

    @Test
    void changing_correct_options_back_is_not_an_adjustment() {
        SessionQuestion question = new SessionQuestion(new ExamSession.SnapshotQuestion(1, 10L,
                QuestionType.MULTIPLE_CHOICE, "Câu", List.of("A", "B", "C"), null, null, null, null, List.of(2, 0)));
        assertThat(question.getCorrectOptions()).containsExactly(0, 2);

        question.changeCorrectOptions(List.of(0), NOW);
        assertThat(question.isAdjusted()).isTrue();

        question.changeCorrectOptions(List.of(2, 0), NOW);
        assertThat(question.isAdjusted()).isFalse();
    }

    @Test
    void null_seeds_preserve_canonical_question_and_option_order() {
        List<SessionQuestion> questions = sampleQuestions(8);
        AttemptOrder order = new AttemptOrder(null, null);

        assertThat(order.orderQuestions(questions)).containsExactlyElementsOf(questions);
        SessionQuestion choice = questions.getFirst();
        assertThat(order.orderOptions(choice)).containsExactly("A", "B", "C", "D");
        for (int i = 0; i < 4; i++) {
            assertThat(order.toCanonicalOption(choice, i)).isEqualTo(i);
            assertThat(order.toDisplayOption(choice, i)).isEqualTo(i);
        }
        assertThat(order.toDisplayOption(choice, null)).isNull();
    }

    @Test
    void question_seed_shuffles_deterministically_and_preserves_all_questions() {
        List<SessionQuestion> questions = sampleQuestions(12);
        AttemptOrder first = new AttemptOrder(123456789L, null);
        AttemptOrder same = new AttemptOrder(123456789L, null);
        AttemptOrder other = new AttemptOrder(987654321L, null);

        List<SessionQuestion> ordered1 = first.orderQuestions(questions);
        List<SessionQuestion> ordered2 = same.orderQuestions(questions);
        List<SessionQuestion> orderedOther = other.orderQuestions(questions);

        assertThat(ordered1).containsExactlyElementsOf(ordered2);
        assertThat(ordered1).containsExactlyInAnyOrderElementsOf(questions);
        assertThat(ordered1).isNotEqualTo(questions);
        assertThat(ordered1).isNotEqualTo(orderedOther);
    }

    @Test
    void option_seed_shuffles_single_choice_deterministically_and_roundtrips_indices() {
        List<SessionQuestion> questions = sampleQuestions(6);
        AttemptOrder order = new AttemptOrder(null, 424242L);
        AttemptOrder same = new AttemptOrder(null, 424242L);

        Set<List<String>> distinctOrders = new HashSet<>();
        for (SessionQuestion question : questions) {
            if (question.isShortAnswer()) {
                assertThat(order.orderOptions(question)).isEmpty();
                assertThat(order.toDisplayOption(question, null)).isNull();
                continue;
            }
            List<String> displayed = order.orderOptions(question);
            assertThat(displayed).containsExactlyElementsOf(same.orderOptions(question));
            assertThat(displayed).containsExactlyInAnyOrderElementsOf(question.getOptions());
            distinctOrders.add(displayed);

            for (int displayIdx = 0; displayIdx < displayed.size(); displayIdx++) {
                int canonicalIdx = order.toCanonicalOption(question, displayIdx);
                assertThat(question.getOptions().get(canonicalIdx)).isEqualTo(displayed.get(displayIdx));
                assertThat(order.toDisplayOption(question, canonicalIdx)).isEqualTo(displayIdx);
            }
        }
        // Các câu khác nhau dùng seed tách theo position nên không dùng chung một hoán vị cố định.
        assertThat(distinctOrders.size()).isGreaterThan(1);
    }

    @Test
    void option_images_follow_their_options_when_shuffled() {
        SessionQuestion question = new SessionQuestion(new ExamSession.SnapshotQuestion(1, 10L,
                QuestionType.SINGLE_CHOICE, "Câu", List.of("A", "B", "C", "D"), 0, null, null, null, null, null, 1,
                null, null, null, null, java.util.Arrays.asList("a.png", null, "c.png", null)));
        AttemptOrder order = new AttemptOrder(null, 424242L);

        List<String> options = order.orderOptions(question);
        List<String> images = order.orderOptionImageUrls(question);

        assertThat(options).isNotEqualTo(List.of("A", "B", "C", "D"));
        for (int i = 0; i < options.size(); i++) {
            String expected = switch (options.get(i)) {
                case "A" -> "/api/files/a.png";
                case "C" -> "/api/files/c.png";
                default -> null;
            };
            assertThat(images.get(i)).isEqualTo(expected);
        }
    }

    @Test
    void question_without_option_images_has_no_image_urls() {
        SessionQuestion question = sampleQuestions(1).getFirst();

        assertThat(new AttemptOrder(null, 99L).orderOptionImageUrls(question)).isNull();
    }

    @Test
    void out_of_range_option_indices_are_rejected() {
        SessionQuestion question = sampleQuestions(1).getFirst();
        AttemptOrder order = new AttemptOrder(null, 99L);

        assertThatThrownBy(() -> order.toCanonicalOption(question, -1)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> order.toCanonicalOption(question, 4)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> order.toDisplayOption(question, 4)).isInstanceOf(IllegalArgumentException.class);
    }

    /**
     * Khi bật cả đảo câu hỏi và đảo đáp án TN: bài trả về học sinh dùng số thứ tự hiển thị (kể cả
     * {@code adjustedPositions}), câu trả lời ngắn không bị đảo đáp án, và đáp án chọn / đáp án đúng khớp
     * đúng nội dung lựa chọn sau khi nộp và đóng kỳ thi.
     */
    @Test
    void attempt_response_maps_shuffled_positions_options_and_adjusted_positions() {
        ExamSession session = ExamSession.schedule(1L, 5L, "Kiểm tra", NOW.plus(Duration.ofHours(1)),
                NOW.plus(Duration.ofHours(3)), ResultVisibility.SCORE_AND_ANSWERS, false, 10, "SHUF01", NOW);
        session.changeShuffle(true, true);

        List<ExamSession.SnapshotQuestion> snapshot = List.of(
                new ExamSession.SnapshotQuestion(1, 101L, QuestionType.SINGLE_CHOICE, "Câu 1",
                        List.of("Đúng 1", "Sai 1A", "Sai 1B", "Sai 1C"), 0, null, null, "Giải thích câu 1"),
                new ExamSession.SnapshotQuestion(2, 102L, QuestionType.SINGLE_CHOICE, "Câu 2",
                        List.of("Sai 2A", "Đúng 2", "Sai 2B", "Sai 2C"), 1, null, null, null),
                new ExamSession.SnapshotQuestion(3, 103L, QuestionType.SHORT_ANSWER, "Câu 3 TLN",
                        List.of(), null, List.of("Hà Nội"), null, "Thủ đô Việt Nam"),
                new ExamSession.SnapshotQuestion(4, 104L, QuestionType.SINGLE_CHOICE, "Câu 4",
                        List.of("Sai 4A", "Sai 4B", "Đúng 4", "Sai 4C"), 2, null, null, null));
        session.open(snapshot, 30, NOW);
        for (int i = 0; i < session.getQuestions().size(); i++) {
            setId(session.getQuestions().get(i), 1000L + i);
        }

        Attempt attempt = Attempt.start(10L, 20L, 1, 30, NOW.plus(Duration.ofHours(3)), NOW, 777L, 888L);
        AttemptOrder order = attempt.order();

        // Học sinh trả lời đúng mọi câu dựa trên giao diện đã đảo; lời giải không bao giờ lộ khi đang làm.
        AttemptResponse inProgress = AttemptResponse.of(attempt, session, NOW);
        assertThat(inProgress.questions()).extracting(AttemptResponse.Item::explanation).containsOnlyNulls();
        assertThat(inProgress.questions()).extracting(AttemptResponse.Item::position).containsExactly(1, 2, 3, 4);
        // Đảo câu chỉ trong từng phần (ADR-0034): các phần trắc nghiệm, trả lời ngắn, trắc nghiệm giữ nguyên thứ tự.
        assertThat(inProgress.questions()).extracting(AttemptResponse.Item::type).containsExactly(
                QuestionType.SINGLE_CHOICE, QuestionType.SINGLE_CHOICE, QuestionType.SHORT_ANSWER,
                QuestionType.SINGLE_CHOICE);
        assertThat(inProgress.questions().get(2).content()).isEqualTo("Câu 3 TLN");
        assertThat(inProgress.questions().get(3).content()).isEqualTo("Câu 4");

        for (AttemptResponse.Item item : inProgress.questions()) {
            SessionQuestion sq = session.question(item.questionId()).orElseThrow();
            if (item.type() == QuestionType.SHORT_ANSWER) {
                assertThat(item.options()).isEmpty();
                attempt.saveTextAnswer(item.questionId(), "Hà Nội", NOW);
            } else {
                String expectedRightText = sq.getOptions().get(sq.getCorrectOption());
                int displayPick = item.options().indexOf(expectedRightText);
                assertThat(displayPick).isGreaterThanOrEqualTo(0);
                attempt.saveAnswer(item.questionId(), order.toCanonicalOption(sq, displayPick), NOW);
            }
        }

        attempt.submit(session.grading(), NOW.plusSeconds(60));
        assertThat(attempt.getCorrectCount()).isEqualTo(4);

        // Giáo viên hủy câu 1 gốc và đóng kỳ thi: vị trí trong adjustedPositions phải là số thứ tự hiển thị của học sinh.
        SessionQuestion canonicalQ1 = session.getQuestions().getFirst();
        canonicalQ1.changeVoided(true, NOW.plusSeconds(90));
        session.close(NOW.plusSeconds(120));

        AttemptResponse revealed = AttemptResponse.of(attempt, session, NOW.plusSeconds(120));
        assertThat(revealed.answersRevealed()).isTrue();
        int q1DisplayPos = revealed.questions().stream()
                .filter(i -> i.questionId().equals(canonicalQ1.getId()))
                .findFirst().orElseThrow().position();
        assertThat(revealed.adjustedPositions()).containsExactly(q1DisplayPos);

        for (AttemptResponse.Item item : revealed.questions()) {
            assertThat(item.correct()).isTrue();
            SessionQuestion sq = session.question(item.questionId()).orElseThrow();
            assertThat(item.explanation()).isEqualTo(sq.getExplanation());
            if (item.type() == QuestionType.SINGLE_CHOICE) {
                assertThat(item.selectedOption()).isEqualTo(item.correctOption());
                assertThat(item.options().get(item.correctOption()))
                        .isEqualTo(sq.getOptions().get(sq.getCorrectOption()));
            } else {
                assertThat(item.textAnswer()).isEqualTo("Hà Nội");
                assertThat(item.acceptedAnswers()).containsExactly("Hà Nội");
                assertThat(item.selectedOption()).isNull();
                assertThat(item.correctOption()).isNull();
            }
        }
    }

    /** ADR-0034: đề chỉ một loại câu là một phần, nên thứ tự ra y như cách đảo trộn cả đề trước đây. */
    @Test
    void single_type_exam_keeps_the_previous_shuffle() {
        List<SessionQuestion> questions = new ArrayList<>();
        for (int i = 1; i <= 10; i++) {
            questions.add(choiceQuestion(i));
        }
        List<SessionQuestion> previous = new ArrayList<>(questions);
        Collections.shuffle(previous, new Random(777L));

        assertThat(new AttemptOrder(777L, null).orderQuestions(questions)).containsExactlyElementsOf(previous);
    }

    /** ADR-0034: câu chỉ đổi chỗ trong khối câu cùng loại liền nhau; các phần giữ nguyên thứ tự. */
    @Test
    void questions_only_move_within_their_part() {
        List<SessionQuestion> questions = new ArrayList<>();
        for (int i = 1; i <= 6; i++) {
            questions.add(choiceQuestion(i));
        }
        for (int i = 7; i <= 10; i++) {
            questions.add(trueFalseQuestion(i));
        }
        for (int i = 11; i <= 14; i++) {
            questions.add(shortAnswerQuestion(i));
        }

        for (long seed = 1; seed <= 50; seed++) {
            List<SessionQuestion> ordered = new AttemptOrder(seed, null).orderQuestions(questions);

            assertThat(ordered.subList(0, 6)).containsExactlyInAnyOrderElementsOf(questions.subList(0, 6));
            assertThat(ordered.subList(6, 10)).containsExactlyInAnyOrderElementsOf(questions.subList(6, 10));
            assertThat(ordered.subList(10, 14)).containsExactlyInAnyOrderElementsOf(questions.subList(10, 14));
        }
        assertThat(new AttemptOrder(2026L, null).orderQuestions(questions)).isNotEqualTo(questions);
    }

    /** ADR-0034: 4 ý của câu đúng sai không bao giờ bị đảo, kể cả khi bật đảo đáp án. */
    @Test
    void true_false_statements_are_never_shuffled() {
        SessionQuestion question = trueFalseQuestion(1);
        AttemptOrder order = new AttemptOrder(1L, 2026L);

        assertThat(order.orderOptions(question)).containsExactly("Ý a", "Ý b", "Ý c", "Ý d");
        assertThat(order.toDisplayOption(question, 2)).isEqualTo(2);
    }

    @Test
    void changing_correct_flags_back_is_not_an_adjustment() {
        SessionQuestion question = trueFalseQuestion(1);

        question.changeCorrectFlags(List.of(false, false, true, true), NOW);
        assertThat(question.isAdjusted()).isTrue();
        assertThat(question.answerKey()).isEqualTo(Grading.AnswerKey.flags(List.of(false, false, true, true)));

        question.changeCorrectFlags(List.of(true, false, true, true), NOW);
        assertThat(question.isAdjusted()).isFalse();
        assertThatThrownBy(() -> question.changeCorrectOptions(List.of(0), NOW))
                .isInstanceOf(IllegalStateException.class);
    }

    /** ADR-0035: học sinh thấy mức độ của câu ngay khi đang làm; câu chưa phân loại không có mức độ. */
    @Test
    void attempt_response_shows_difficulty_while_in_progress() {
        ExamSession session = ExamSession.schedule(1L, 5L, "Kiểm tra", NOW.plus(Duration.ofHours(1)),
                NOW.plus(Duration.ofHours(3)), ResultVisibility.HIDDEN, false, 10, "LEVEL1", NOW);
        session.open(List.of(
                new ExamSession.SnapshotQuestion(1, 101L, QuestionType.SINGLE_CHOICE, "Câu 1", List.of("A", "B"), 0,
                        null, null, null, null, null, 1, 7L, "Số hữu tỉ", "Toán 7", Difficulty.APPLY),
                new ExamSession.SnapshotQuestion(2, 102L, QuestionType.SINGLE_CHOICE, "Câu 2", List.of("A", "B"), 1,
                        null, null)), 30, NOW);
        for (int i = 0; i < session.getQuestions().size(); i++) {
            setId(session.getQuestions().get(i), 2000L + i);
        }
        Attempt attempt = Attempt.start(10L, 20L, 1, 30, NOW.plus(Duration.ofHours(3)), NOW, 1L, 2L);

        AttemptResponse response = AttemptResponse.of(attempt, session, NOW);

        assertThat(response.questions()).extracting(AttemptResponse.Item::difficulty)
                .containsExactly(Difficulty.APPLY, null);
    }

    private static SessionQuestion choiceQuestion(int position) {
        return question(new ExamSession.SnapshotQuestion(position, (long) position, QuestionType.SINGLE_CHOICE,
                "TN " + position, List.of("A", "B", "C", "D"), 0, null, null));
    }

    private static SessionQuestion trueFalseQuestion(int position) {
        return question(new ExamSession.SnapshotQuestion(position, (long) position, QuestionType.TRUE_FALSE,
                "ĐS " + position, List.of("Ý a", "Ý b", "Ý c", "Ý d"), null, null, null, null, null,
                List.of(true, false, true, true), 4));
    }

    private static SessionQuestion shortAnswerQuestion(int position) {
        return question(new ExamSession.SnapshotQuestion(position, (long) position, QuestionType.SHORT_ANSWER,
                "TLN " + position, List.of(), null, List.of("1"), null));
    }

    private static SessionQuestion question(ExamSession.SnapshotQuestion snapshot) {
        SessionQuestion question = new SessionQuestion(snapshot);
        setId(question, (long) snapshot.position());
        return question;
    }

    private static List<SessionQuestion> sampleQuestions(int count) {
        List<SessionQuestion> list = new ArrayList<>();
        for (int i = 1; i <= count; i++) {
            ExamSession.SnapshotQuestion snap = i % 3 == 0
                    ? new ExamSession.SnapshotQuestion(i, (long) i, QuestionType.SHORT_ANSWER, "TLN " + i,
                            List.of(), null, List.of("ans" + i), null)
                    : new ExamSession.SnapshotQuestion(i, (long) i, QuestionType.SINGLE_CHOICE, "TN " + i,
                            List.of("A", "B", "C", "D"), 0, null, null);
            SessionQuestion sq = new SessionQuestion(snap);
            setId(sq, (long) i);
            list.add(sq);
        }
        return list;
    }

    private static void setId(SessionQuestion question, Long id) {
        try {
            Field field = SessionQuestion.class.getDeclaredField("id");
            field.setAccessible(true);
            field.set(question, id);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }
}
