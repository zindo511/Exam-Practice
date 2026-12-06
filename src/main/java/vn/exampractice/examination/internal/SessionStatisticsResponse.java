package vn.exampractice.examination.internal;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Thống kê của một kỳ thi cho trang tổng quan: phân bố điểm và tỉ lệ đúng từng câu. Mỗi học sinh tính một lần, bằng
 * lần đại diện (điểm cao nhất trong các lần đã kết thúc, ADR-0026), giống phần tóm tắt của bảng điểm.
 *
 * @param maxScore     thang điểm của kỳ thi
 * @param gradedCount  số học sinh có ít nhất một lần đã kết thúc; là mẫu số của tỉ lệ đúng
 * @param scoreBuckets {@value #BUCKET_COUNT} khoảng điểm bằng nhau trên thang điểm, ví dụ thang 10 là 0–1, 1–2, …,
 *                     9–10: phần tử thứ {@code i} là số học sinh có điểm trong {@code [i, i + 1)} phần mười thang
 *                     điểm; khoảng cuối gồm cả điểm tối đa
 * @param questions    từng câu trong bản chụp đề, câu khó nhất (ít học sinh đúng nhất) trước, cùng số đúng thì theo
 *                     thứ tự trong đề; rỗng nếu kỳ thi chưa mở
 */
record SessionStatisticsResponse(
        int maxScore,
        long gradedCount,
        List<Long> scoreBuckets,
        List<QuestionStat> questions) {

    static final int BUCKET_COUNT = 10;

    /**
     * Một câu và số học sinh làm đúng.
     *
     * @param correctCount số học sinh đúng câu này trong lần đại diện; câu đã hủy thì bằng {@code gradedCount}
     * @param blankCount   số học sinh bỏ trống câu này trong lần đại diện
     */
    record QuestionStat(
            Long questionId,
            int position,
            QuestionType type,
            String content,
            boolean voided,
            long correctCount,
            long blankCount) {
    }

    /**
     * @param questions bản chụp đề của kỳ thi
     * @param attempts  các lần đã kết thúc của kỳ thi, đã tải sẵn đáp án
     */
    static SessionStatisticsResponse of(int maxScore, List<SessionQuestion> questions, Collection<Attempt> attempts) {
        List<Attempt> best = StudentAttempts.byStudent(attempts).values().stream()
                .map(StudentAttempts::best)
                .filter(Objects::nonNull)
                .toList();

        long[] buckets = new long[BUCKET_COUNT];
        for (Attempt attempt : best) {
            buckets[bucketOf(attempt.getScore(), maxScore)]++;
        }

        List<Map<Long, Answer>> answers = best.stream()
                .map(attempt -> attempt.getAnswers().stream()
                        .collect(Collectors.toMap(Answer::getSessionQuestionId, Function.identity())))
                .toList();
        List<QuestionStat> stats = new ArrayList<>();
        for (SessionQuestion question : questions) {
            Grading.AnswerKey key = question.answerKey();
            long correct = answers.stream().filter(byQuestion -> key.matches(byQuestion.get(question.getId()))).count();
            long blank = answers.stream().filter(byQuestion -> !byQuestion.containsKey(question.getId())).count();
            stats.add(new QuestionStat(question.getId(), question.getPosition(), question.getType(),
                    question.getContent(), question.isVoided(), correct, blank));
        }
        stats.sort(Comparator.comparingLong(QuestionStat::correctCount).thenComparingInt(QuestionStat::position));

        List<Long> bucketList = new ArrayList<>();
        for (long count : buckets) {
            bucketList.add(count);
        }
        return new SessionStatisticsResponse(maxScore, best.size(), bucketList, stats);
    }

    /** Ví dụ thang 10: 6.99 vào khoảng 6–7 (vị trí 6), 10 vào khoảng cuối 9–10. */
    static int bucketOf(BigDecimal score, int maxScore) {
        int index = score.multiply(BigDecimal.valueOf(BUCKET_COUNT))
                .divide(BigDecimal.valueOf(maxScore), 0, RoundingMode.FLOOR)
                .intValue();
        return Math.clamp(index, 0, BUCKET_COUNT - 1);
    }
}
