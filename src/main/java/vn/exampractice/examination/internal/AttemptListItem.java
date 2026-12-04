package vn.exampractice.examination.internal;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Một lần làm bài trong danh sách các lần của kỳ thi (ADR-0026), để xem tiến bộ qua từng lần.
 *
 * @param attemptNumber lần thứ mấy của học sinh, từ 1
 * @param latest        có phải lần mới nhất không
 * @param submittedAt   lúc lần này kết thúc; rỗng khi đang làm
 * @param correctCount  rỗng khi đang làm, hoặc khi học sinh xem mà kỳ thi ẩn điểm
 * @param score         rỗng khi đang làm, hoặc khi học sinh xem mà kỳ thi ẩn điểm
 */
record AttemptListItem(
        Long attemptId,
        Long studentId,
        int attemptNumber,
        boolean latest,
        AttemptStatus status,
        Instant startedAt,
        Instant submittedAt,
        Integer correctCount,
        BigDecimal score) {

    /** Giáo viên luôn thấy điểm. */
    static AttemptListItem forTeacher(Attempt attempt) {
        return of(attempt, true);
    }

    /** Học sinh thấy điểm theo cài đặt xem kết quả của kỳ thi, giống {@link MySessionResponse}. */
    static AttemptListItem forStudent(Attempt attempt, ExamSession session) {
        return of(attempt, session.getResultVisibility() != ResultVisibility.HIDDEN);
    }

    private static AttemptListItem of(Attempt attempt, boolean showScore) {
        return new AttemptListItem(attempt.getId(), attempt.getStudentId(), attempt.getAttemptNumber(),
                attempt.isLatest(), attempt.getStatus(), attempt.getStartedAt(), attempt.getSubmittedAt(),
                showScore ? attempt.getCorrectCount() : null, showScore ? attempt.getScore() : null);
    }
}
