package vn.exampractice.examination.internal;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Kỳ thi trả cho học sinh đã tham gia hoặc được giao qua lớp: đủ để hiện phòng chờ và biết khi nào kỳ thi mở. Không có mã
 * tham gia và ID đề, vì đó là thông tin của giáo viên. Học sinh làm nhiều lần (ADR-0026) thì trạng thái lấy
 * từ lần mới nhất, còn điểm là điểm đại diện (cao nhất trong các lần đã kết thúc).
 *
 * @param durationMinutes  rỗng tới khi kỳ thi mở
 * @param resultVisibility để giao diện biết có hiện điểm, đáp án hay không
 * @param proctored        có giám sát không, để phòng chờ biết có bật toàn màn hình khi bắt đầu không
 * @param maxScore         thang điểm, để hiện điểm dạng "8.50 / 10"
 * @param maxAttempts      số lần được làm; 0 là không giới hạn
 * @param attemptCount     số lần đã bắt đầu, kể cả lần đang làm
 * @param attemptId        lần làm mới nhất; rỗng nếu chưa bắt đầu
 * @param attemptStatus    trạng thái lần mới nhất, để giao diện hiện nút "Bắt đầu", "Tiếp tục", "Làm lại" hay
 *                         "Xem điểm"
 * @param submittedAt      lúc lần mới nhất kết thúc (nộp, hết giờ hoặc bị khóa); rỗng khi chưa kết thúc
 * @param correctCount     của lần đại diện; chỉ có khi đã có lần kết thúc và kỳ thi không ẩn điểm
 * @param score            điểm đại diện; chỉ có khi đã có lần kết thúc và kỳ thi không ẩn điểm
 * @param joined           đã vào kỳ thi chưa; {@code false} là được giao qua lớp mà chưa vào (ADR-0037): kỳ thi chưa
 *                         kết thúc thì giao diện gọi {@code POST /my-sessions/{id}/join}, đã đóng thì là vắng thi
 */
record MySessionResponse(
        Long id,
        String title,
        SessionStatus status,
        Instant startAt,
        Instant endAt,
        Integer durationMinutes,
        ResultVisibility resultVisibility,
        boolean proctored,
        int maxScore,
        int maxAttempts,
        int attemptCount,
        Long attemptId,
        AttemptStatus attemptStatus,
        Instant submittedAt,
        Integer correctCount,
        BigDecimal score,
        boolean joined) {

    /** @param attempts các lần làm của học sinh trong kỳ thi, hoặc {@code null} nếu chưa bắt đầu */
    static MySessionResponse from(ExamSession session, StudentAttempts attempts) {
        return from(session, attempts, true);
    }

    /** @param joined học sinh đã vào kỳ thi chưa */
    static MySessionResponse from(ExamSession session, StudentAttempts attempts, boolean joined) {
        Attempt latest = attempts == null ? null : attempts.latest();
        Attempt best = attempts == null ? null : attempts.best();
        boolean showScore = best != null && session.getResultVisibility() != ResultVisibility.HIDDEN;
        return new MySessionResponse(session.getId(), session.getTitle(), session.getStatus(),
                session.getStartAt(), session.getEndAt(), session.getDurationMinutes(),
                session.getResultVisibility(), session.isProctored(), session.getMaxScore(),
                session.getMaxAttempts(), attempts == null ? 0 : attempts.count(),
                latest == null ? null : latest.getId(),
                latest == null ? null : latest.getStatus(),
                latest == null ? null : latest.getSubmittedAt(),
                showScore ? best.getCorrectCount() : null,
                showScore ? best.getScore() : null,
                joined);
    }
}
