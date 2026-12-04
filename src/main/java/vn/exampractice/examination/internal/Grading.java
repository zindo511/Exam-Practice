package vn.exampractice.examination.internal;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import vn.exampractice.shared.text.ShortAnswer;

/**
 * Cách chấm một bài làm của kỳ thi (ADR-0016): mỗi câu 1 điểm, điểm bài là
 * {@code số câu đúng / tổng số câu × maxScore}, làm tròn 2 chữ số thập phân theo {@code HALF_UP}.
 *
 * @param answerKeys đáp án đúng của từng câu trong bản chụp đề, theo ID của {@link SessionQuestion}
 * @param maxScore   thang điểm của kỳ thi
 */
record Grading(Map<Long, AnswerKey> answerKeys, int maxScore) {

    static final int SCORE_SCALE = 2;

    Grading {
        answerKeys = Map.copyOf(Objects.requireNonNull(answerKeys, "answerKeys"));
        if (answerKeys.isEmpty()) {
            throw new IllegalArgumentException("an exam session has at least one question");
        }
    }

    int totalQuestions() {
        return answerKeys.size();
    }

    boolean isCorrect(Answer answer) {
        AnswerKey key = answerKeys.get(answer.getSessionQuestionId());
        return key != null && key.matches(answer);
    }

    /** Ví dụ thang 10, đúng 7/30 câu: 7 × 10 / 30 = 2.333… → 2.33. */
    BigDecimal score(int correctCount) {
        return BigDecimal.valueOf((long) correctCount * maxScore)
                .divide(BigDecimal.valueOf(totalQuestions()), SCORE_SCALE, RoundingMode.HALF_UP);
    }

    /**
     * Đáp án đúng của một câu: vị trí lựa chọn (trắc nghiệm) hoặc các đáp án chấp nhận được (trả lời ngắn,
     * ADR-0025). Đúng một trong hai có giá trị.
     */
    record AnswerKey(Integer correctOption, List<String> acceptedAnswers) {

        AnswerKey {
            if ((correctOption == null) == (acceptedAnswers == null)) {
                throw new IllegalArgumentException("exactly one of correctOption and acceptedAnswers is required");
            }
            acceptedAnswers = acceptedAnswers == null ? null : List.copyOf(acceptedAnswers);
        }

        static AnswerKey choice(int correctOption) {
            return new AnswerKey(correctOption, null);
        }

        static AnswerKey text(List<String> acceptedAnswers) {
            return new AnswerKey(null, acceptedAnswers);
        }

        /**
         * Đáp án của học sinh có đúng không; {@code null} (bỏ trống) và đáp án sai loại (chọn cho câu gõ và
         * ngược lại) đều sai.
         */
        boolean matches(Answer answer) {
            if (answer == null) {
                return false;
            }
            if (correctOption != null) {
                return correctOption.equals(answer.getSelectedOption());
            }
            return ShortAnswer.matchesAny(answer.getTextAnswer(), acceptedAnswers);
        }
    }
}
