package vn.exampractice.examination.internal;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static vn.exampractice.examination.internal.Grading.AnswerKey.choice;
import static vn.exampractice.examination.internal.Grading.AnswerKey.flags;
import static vn.exampractice.examination.internal.Grading.AnswerKey.text;

/** Unit test cho {@link Grading}: trọng số câu và chấm từng phần câu đúng sai (ADR-0034). */
class GradingTest {

    private static final Instant NOW = Instant.parse("2026-12-17T08:00:00Z");
    private static final List<Boolean> KEY = List.of(true, false, true, true);

    /** Bảng điểm THPT: đúng 0, 1, 2, 3, 4 ý được 0; 0,1; 0,25; 0,5; 1 lần điểm câu. Ý bỏ trống tính là sai. */
    @Test
    void true_false_ratio_follows_number_of_correct_statements() {
        Grading.AnswerKey key = flags(KEY);

        assertThat(key.earnedRatio(trueFalse(1L, false, true, false, false))).isEqualByComparingTo("0");
        assertThat(key.earnedRatio(trueFalse(1L, true, true, false, false))).isEqualByComparingTo("0.1");
        assertThat(key.earnedRatio(trueFalse(1L, true, false, false, false))).isEqualByComparingTo("0.25");
        assertThat(key.earnedRatio(trueFalse(1L, true, false, true, null))).isEqualByComparingTo("0.5");
        assertThat(key.earnedRatio(trueFalse(1L, true, false, true, true))).isEqualByComparingTo("1");
        assertThat(key.earnedRatio(null)).isEqualByComparingTo("0");
    }

    @Test
    void true_false_is_correct_only_when_all_four_statements_are_right() {
        Grading.AnswerKey key = flags(KEY);

        assertThat(key.matches(trueFalse(1L, true, false, true, true))).isTrue();
        assertThat(key.matches(trueFalse(1L, true, false, true, null))).isFalse();
        assertThat(key.asVoided().matches(null)).isTrue();
        assertThat(key.asVoided().earnedRatio(null)).isEqualByComparingTo("1");
    }

    /**
     * Ví dụ ở ADR-0034 mục 5: đề Toán thang 10, trọng số 1/4/2, tổng 40. Đúng 10 câu Phần I, Phần II đúng 4, 3, 2, 1
     * ý, đúng 4 câu Phần III: 25,4 / 40 → 6,35 điểm, 15 câu đúng hoàn toàn.
     */
    @Test
    void thpt_math_example_scores_6_35() {
        Map<Long, Grading.AnswerKey> keys = new HashMap<>();
        Map<Long, Integer> weights = new HashMap<>();
        List<Answer> answers = new ArrayList<>();
        for (long id = 1; id <= 12; id++) {
            keys.put(id, choice(0));
            weights.put(id, 1);
            if (id <= 10) {
                answers.add(Answer.choice(id, 0, NOW));
            }
        }
        for (long id = 13; id <= 16; id++) {
            keys.put(id, flags(KEY));
            weights.put(id, 4);
        }
        answers.add(trueFalse(13L, true, false, true, true));
        answers.add(trueFalse(14L, true, false, true, false));
        answers.add(trueFalse(15L, true, false, false, false));
        answers.add(trueFalse(16L, true, true, false, null));
        for (long id = 17; id <= 22; id++) {
            keys.put(id, text(List.of("2")));
            weights.put(id, 2);
            if (id <= 20) {
                answers.add(Answer.text(id, "2", NOW));
            }
        }
        Grading grading = new Grading(keys, weights, 10);

        assertThat(grading.score(answers)).isEqualTo(new BigDecimal("6.35"));
        assertThat(grading.countCorrect(answers)).isEqualTo(15);
        assertThat(grading.maxPoints(1L)).isEqualTo(new BigDecimal("0.25"));
        assertThat(grading.maxPoints(13L)).isEqualTo(new BigDecimal("1.00"));
        assertThat(grading.earnedPoints(14L, answers.get(11))).isEqualTo(new BigDecimal("0.50"));
        assertThat(grading.earnedPoints(17L, null)).isEqualTo(new BigDecimal("0.00"));
        assertThat(grading.maxPoints(17L)).isEqualTo(new BigDecimal("0.50"));
    }

    /** Mọi câu trọng số 1, không có câu đúng sai: ra đúng công thức cũ của ADR-0016, kể cả chữ số làm tròn. */
    @Test
    void equal_weights_give_the_same_score_as_the_old_formula() {
        for (int total = 1; total <= 40; total++) {
            Map<Long, Grading.AnswerKey> keys = new HashMap<>();
            for (long id = 1; id <= total; id++) {
                keys.put(id, choice(0));
            }
            for (int maxScore : new int[] {1, 7, 10, 20, 100}) {
                Grading grading = new Grading(keys, maxScore);
                for (int correct = 0; correct <= total; correct++) {
                    List<Answer> answers = new ArrayList<>();
                    for (long id = 1; id <= total; id++) {
                        answers.add(Answer.choice(id, id <= correct ? 0 : 1, NOW));
                    }
                    BigDecimal old = BigDecimal.valueOf((long) correct * maxScore)
                            .divide(BigDecimal.valueOf(total), Grading.SCORE_SCALE, RoundingMode.HALF_UP);
                    assertThat(grading.score(answers)).isEqualTo(old);
                }
            }
        }
    }

    @Test
    void every_question_needs_a_positive_weight() {
        assertThatThrownBy(() -> new Grading(Map.of(1L, choice(0), 2L, choice(0)), Map.of(1L, 1), 10))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new Grading(Map.of(1L, choice(0)), Map.of(1L, 0), 10))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void true_false_key_needs_four_values() {
        assertThatThrownBy(() -> flags(List.of(true, false, true)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> flags(Arrays.asList(true, false, null, true)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    private static Answer trueFalse(Long questionId, Boolean... flags) {
        return Answer.trueFalse(questionId, Arrays.asList(flags), NOW);
    }
}
