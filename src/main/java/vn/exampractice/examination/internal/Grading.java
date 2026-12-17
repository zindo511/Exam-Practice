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
 * Cách chấm một bài làm của kỳ thi (ADR-0016, ADR-0034).
 *
 * <ol>
 *   <li>Mỗi câu có <b>tỉ lệ đạt</b> từ 0 đến 1 ({@link AnswerKey#earnedRatio}): câu đúng sai theo số ý đúng, các loại
 *       câu khác 1 nếu đúng, 0 nếu sai hoặc bỏ trống.</li>
 *   <li><b>Điểm đạt</b> của câu = trọng số × tỉ lệ đạt; cộng lại được tổng điểm đạt của bài. Tổng trọng số mọi câu là
 *       tổng tối đa.</li>
 *   <li>{@code score = tổng điểm đạt × maxScore / tổng tối đa}: nhân trước, chia sau và chỉ làm tròn một lần ở cuối, 2
 *       chữ số thập phân theo {@code HALF_UP}.</li>
 * </ol>
 *
 * <p>Mọi câu trọng số 1 và chỉ có tỉ lệ đạt 0 hoặc 1 thì công thức trở về {@code số câu đúng × maxScore / tổng số
 * câu} của ADR-0016, nên bài cũ chấm lại vẫn ra đúng điểm cũ.
 *
 * @param answerKeys đáp án đúng của từng câu trong bản chụp đề, theo ID của {@link SessionQuestion}
 * @param weights    trọng số của từng câu, cùng bộ ID với {@code answerKeys}
 * @param maxScore   thang điểm của kỳ thi
 */
record Grading(Map<Long, AnswerKey> answerKeys, Map<Long, Integer> weights, int maxScore) {

    static final int SCORE_SCALE = 2;

    /** Câu đúng sai luôn có đúng 4 ý (ADR-0034). */
    static final int TRUE_FALSE_STATEMENTS = 4;

    /** Tỉ lệ đạt của câu đúng sai theo số ý đúng 0, 1, 2, 3, 4 (bảng điểm THPT, ADR-0034). */
    private static final List<BigDecimal> TRUE_FALSE_RATIOS = List.of(
            BigDecimal.ZERO, new BigDecimal("0.1"), new BigDecimal("0.25"), new BigDecimal("0.5"), BigDecimal.ONE);

    Grading {
        answerKeys = Map.copyOf(Objects.requireNonNull(answerKeys, "answerKeys"));
        weights = Map.copyOf(Objects.requireNonNull(weights, "weights"));
        if (answerKeys.isEmpty()) {
            throw new IllegalArgumentException("an exam session has at least one question");
        }
        if (!weights.keySet().equals(answerKeys.keySet())) {
            throw new IllegalArgumentException("every question needs exactly one weight");
        }
        if (weights.values().stream().anyMatch(weight -> weight < 1)) {
            throw new IllegalArgumentException("weights must be at least 1");
        }
    }

    /** Mọi câu trọng số 1. */
    Grading(Map<Long, AnswerKey> answerKeys, int maxScore) {
        this(answerKeys, Objects.requireNonNull(answerKeys, "answerKeys").keySet().stream()
                .collect(Collectors.toMap(Function.identity(), id -> 1)), maxScore);
    }

    int totalQuestions() {
        return answerKeys.size();
    }

    /**
     * Số câu đúng hoàn toàn của một bài, tính trên mọi câu của kỳ thi chứ không chỉ các câu đã trả lời: câu đúng sai
     * chỉ được đếm khi đúng cả 4 ý; câu đã hủy được tính đúng cả khi học sinh bỏ trống (ADR-0027).
     */
    int countCorrect(Collection<Answer> answers) {
        Map<Long, Answer> byQuestion = byQuestion(answers);
        return (int) answerKeys.entrySet().stream()
                .filter(entry -> entry.getValue().matches(byQuestion.get(entry.getKey())))
                .count();
    }

    /**
     * Điểm bài theo thang của kỳ thi. Ví dụ đề Toán thang 10, tổng trọng số 40, tổng điểm đạt 25,4:
     * {@code 25,4 × 10 / 40 = 6,35}. Đề 30 câu trọng số 1, đúng 7 câu: {@code 7 × 10 / 30 = 2,333… → 2,33}.
     */
    BigDecimal score(Collection<Answer> answers) {
        Map<Long, Answer> byQuestion = byQuestion(answers);
        BigDecimal earned = answerKeys.entrySet().stream()
                .map(entry -> entry.getValue().earnedRatio(byQuestion.get(entry.getKey()))
                        .multiply(BigDecimal.valueOf(weights.get(entry.getKey()))))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return toScale(earned);
    }

    /**
     * Điểm một câu đạt được theo thang của kỳ thi, làm tròn 2 chữ số; chỉ để hiển thị. Cộng các số đã làm tròn có thể
     * lệch {@link #score} 0,01, nên điểm bài luôn lấy từ {@link #score}.
     */
    BigDecimal earnedPoints(Long sessionQuestionId, Answer answer) {
        BigDecimal ratio = keyOf(sessionQuestionId).earnedRatio(answer);
        return toScale(ratio.multiply(BigDecimal.valueOf(weights.get(sessionQuestionId))));
    }

    /** Điểm tối đa của một câu theo thang của kỳ thi, làm tròn 2 chữ số; chỉ để hiển thị. */
    BigDecimal maxPoints(Long sessionQuestionId) {
        keyOf(sessionQuestionId);
        return toScale(BigDecimal.valueOf(weights.get(sessionQuestionId)));
    }

    /** Quy một lượng trọng số về thang của kỳ thi: nhân {@code maxScore} trước, chia tổng trọng số sau. */
    private BigDecimal toScale(BigDecimal weighted) {
        return weighted.multiply(BigDecimal.valueOf(maxScore))
                .divide(BigDecimal.valueOf(totalWeight()), SCORE_SCALE, RoundingMode.HALF_UP);
    }

    private long totalWeight() {
        return weights.values().stream().mapToLong(Integer::longValue).sum();
    }

    private AnswerKey keyOf(Long sessionQuestionId) {
        AnswerKey key = answerKeys.get(sessionQuestionId);
        if (key == null) {
            throw new IllegalArgumentException("Question " + sessionQuestionId + " is not in this session");
        }
        return key;
    }

    private static Map<Long, Answer> byQuestion(Collection<Answer> answers) {
        return answers.stream().collect(Collectors.toMap(Answer::getSessionQuestionId, Function.identity()));
    }

    /**
     * Đáp án đúng của một câu: vị trí lựa chọn (trắc nghiệm), các vị trí lựa chọn (trắc nghiệm nhiều đáp án,
     * ADR-0033), đúng sai của 4 ý (đúng sai, ADR-0034) hoặc các đáp án chấp nhận được (trả lời ngắn, ADR-0025). Đúng
     * một trong bốn có giá trị.
     *
     * @param correctOptions các vị trí đúng; so như tập hợp, không tính thứ tự
     * @param voided         câu đã hủy: mọi bài đều đạt trọn câu này, kể cả bỏ trống (ADR-0027)
     * @param correctFlags   đúng sai của 4 ý theo thứ tự ý
     */
    record AnswerKey(Integer correctOption, List<String> acceptedAnswers, boolean voided, Set<Integer> correctOptions,
                     List<Boolean> correctFlags) {

        AnswerKey {
            int kinds = (correctOption == null ? 0 : 1) + (acceptedAnswers == null ? 0 : 1)
                    + (correctOptions == null ? 0 : 1) + (correctFlags == null ? 0 : 1);
            if (kinds != 1) {
                throw new IllegalArgumentException(
                        "exactly one of correctOption, correctOptions, correctFlags and acceptedAnswers is required");
            }
            acceptedAnswers = acceptedAnswers == null ? null : List.copyOf(acceptedAnswers);
            correctOptions = correctOptions == null ? null : Set.copyOf(correctOptions);
            if (correctFlags != null && (correctFlags.size() != TRUE_FALSE_STATEMENTS
                    || correctFlags.stream().anyMatch(Objects::isNull))) {
                throw new IllegalArgumentException("correctFlags must have 4 true/false values");
            }
            correctFlags = correctFlags == null ? null : List.copyOf(correctFlags);
        }

        static AnswerKey choice(int correctOption) {
            return new AnswerKey(correctOption, null, false, null, null);
        }

        static AnswerKey choices(Collection<Integer> correctOptions) {
            return new AnswerKey(null, null, false, Set.copyOf(correctOptions), null);
        }

        static AnswerKey flags(List<Boolean> correctFlags) {
            return new AnswerKey(null, null, false, null, correctFlags);
        }

        static AnswerKey text(List<String> acceptedAnswers) {
            return new AnswerKey(null, acceptedAnswers, false, null, null);
        }

        AnswerKey asVoided() {
            return new AnswerKey(correctOption, acceptedAnswers, true, correctOptions, correctFlags);
        }

        /**
         * Đáp án của học sinh có đúng hoàn toàn không: tỉ lệ đạt bằng 1. Câu đúng sai phải đúng cả 4 ý.
         */
        boolean matches(Answer answer) {
            return earnedRatio(answer).compareTo(BigDecimal.ONE) == 0;
        }

        /**
         * Tỉ lệ đạt của câu, từ 0 đến 1. {@code null} (bỏ trống) và đáp án sai loại (chọn cho câu gõ và ngược lại)
         * được 0. Câu đúng sai tính theo số ý đúng ({@link #TRUE_FALSE_RATIOS}); ý bỏ trống tính là sai.
         */
        BigDecimal earnedRatio(Answer answer) {
            if (voided) {
                return BigDecimal.ONE;
            }
            if (answer == null) {
                return BigDecimal.ZERO;
            }
            if (correctFlags != null) {
                return TRUE_FALSE_RATIOS.get(correctStatements(answer.getTrueFalse()));
            }
            return isFullyCorrect(answer) ? BigDecimal.ONE : BigDecimal.ZERO;
        }

        private boolean isFullyCorrect(Answer answer) {
            if (correctOption != null) {
                return correctOption.equals(answer.getSelectedOption());
            }
            if (correctOptions != null) {
                // Đúng hết mới có điểm (ADR-0033): thiếu hay thừa một lựa chọn đều sai.
                return answer.getSelectedOptions() != null
                        && correctOptions.equals(Set.copyOf(answer.getSelectedOptions()));
            }
            return ShortAnswer.matchesAny(answer.getTextAnswer(), acceptedAnswers);
        }

        /** Số ý học sinh trả lời trùng đáp án; ý {@code null} (chưa trả lời) không được tính. */
        private int correctStatements(List<Boolean> answered) {
            if (answered == null) {
                return 0;
            }
            int correct = 0;
            for (int i = 0; i < correctFlags.size() && i < answered.size(); i++) {
                if (correctFlags.get(i).equals(answered.get(i))) {
                    correct++;
                }
            }
            return correct;
        }
    }
}
