package vn.exampractice.examination.internal;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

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

    /**
     * Số câu đúng của một bài, tính trên mọi câu của kỳ thi chứ không chỉ các câu đã trả lời: câu đã hủy được
     * tính đúng cả khi học sinh bỏ trống (ADR-0027).
     */
    int countCorrect(Collection<Answer> answers) {
        Map<Long, Answer> byQuestion = answers.stream()
                .collect(Collectors.toMap(Answer::getSessionQuestionId, Function.identity()));
        return (int) answerKeys.entrySet().stream()
                .filter(entry -> entry.getValue().matches(byQuestion.get(entry.getKey())))
                .count();
    }

    /** Ví dụ thang 10, đúng 7/30 câu: 7 × 10 / 30 = 2.333… → 2.33. */
    BigDecimal score(int correctCount) {
        return BigDecimal.valueOf((long) correctCount * maxScore)
                .divide(BigDecimal.valueOf(totalQuestions()), SCORE_SCALE, RoundingMode.HALF_UP);
    }

    /**
     * Đáp án đúng của một câu: vị trí lựa chọn (trắc nghiệm), các vị trí lựa chọn (trắc nghiệm nhiều đáp án,
     * ADR-0033) hoặc các đáp án chấp nhận được (trả lời ngắn, ADR-0025). Đúng một trong ba có giá trị.
     *
     * @param correctOptions các vị trí đúng; so như tập hợp, không tính thứ tự
     * @param voided         câu đã hủy: mọi bài đều đúng câu này, kể cả bỏ trống (ADR-0027)
     */
    record AnswerKey(Integer correctOption, List<String> acceptedAnswers, boolean voided, Set<Integer> correctOptions) {

        AnswerKey {
            int kinds = (correctOption == null ? 0 : 1) + (acceptedAnswers == null ? 0 : 1)
                    + (correctOptions == null ? 0 : 1);
            if (kinds != 1) {
                throw new IllegalArgumentException(
                        "exactly one of correctOption, correctOptions and acceptedAnswers is required");
            }
            acceptedAnswers = acceptedAnswers == null ? null : List.copyOf(acceptedAnswers);
            correctOptions = correctOptions == null ? null : Set.copyOf(correctOptions);
        }

        static AnswerKey choice(int correctOption) {
            return new AnswerKey(correctOption, null, false, null);
        }

        static AnswerKey choices(Collection<Integer> correctOptions) {
            return new AnswerKey(null, null, false, Set.copyOf(correctOptions));
        }

        static AnswerKey text(List<String> acceptedAnswers) {
            return new AnswerKey(null, acceptedAnswers, false, null);
        }

        AnswerKey asVoided() {
            return new AnswerKey(correctOption, acceptedAnswers, true, correctOptions);
        }

        /**
         * Đáp án của học sinh có đúng không; {@code null} (bỏ trống) và đáp án sai loại (chọn cho câu gõ và
         * ngược lại) đều sai.
         */
        boolean matches(Answer answer) {
            if (voided) {
                return true;
            }
            if (answer == null) {
                return false;
            }
            if (correctOption != null) {
                return correctOption.equals(answer.getSelectedOption());
            }
            if (correctOptions != null) {
                // Đúng hết mới có điểm (ADR-0033): thiếu hay thừa một lựa chọn đều sai.
                return answer.getSelectedOptions() != null && correctOptions.equals(Set.copyOf(answer.getSelectedOptions()));
            }
            return ShortAnswer.matchesAny(answer.getTextAnswer(), acceptedAnswers);
        }
    }
}
