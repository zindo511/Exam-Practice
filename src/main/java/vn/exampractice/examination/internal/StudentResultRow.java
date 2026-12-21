package vn.exampractice.examination.internal;

import java.math.BigDecimal;
import java.time.Instant;

import vn.exampractice.identity.dto.UserSummary;

/**
 * Một dòng trên bảng điểm của giáo viên: một học sinh đã tham gia kỳ thi, hoặc được
 * giao qua lớp mà chưa vào (ADR-0037). Học sinh làm nhiều lần thì vẫn một
 * dòng; các lần xem ở {@code GET /api/exam/sessions/{id}/attempts?studentId=} (ADR-0026). Giáo viên luôn thấy
 * điểm, không phụ thuộc {@link ResultVisibility}.
 *
 * @param username      rỗng nếu không tìm thấy tài khoản
 * @param fullName      rỗng nếu không tìm thấy tài khoản
 * @param joinedAt      rỗng nếu được giao mà chưa vào; kỳ thi đã đóng thì là vắng thi
 * @param attemptId     lần làm mới nhất; rỗng nếu học sinh chưa làm lần nào
 * @param attemptStatus trạng thái của lần mới nhất
 * @param startedAt     lúc bắt đầu lần mới nhất
 * @param submittedAt   lúc lần mới nhất kết thúc; rỗng khi đang làm
 * @param attemptCount  số lần đã bắt đầu, kể cả lần đang làm
 * @param correctCount  của lần đại diện (điểm cao nhất); rỗng khi chưa có lần nào kết thúc
 * @param score         điểm đại diện: cao nhất trong các lần đã kết thúc; rỗng khi chưa có lần nào kết thúc
 */
record StudentResultRow(
        Long studentId,
        String username,
        String fullName,
        Instant joinedAt,
        Long attemptId,
        AttemptStatus attemptStatus,
        Instant startedAt,
        Instant submittedAt,
        int attemptCount,
        Integer correctCount,
        BigDecimal score) {

    /** Học sinh được giao mà chưa vào kỳ thi. */
    static StudentResultRow notJoined(Long studentId, UserSummary user) {
        return new StudentResultRow(studentId, user == null ? null : user.username(),
                user == null ? null : user.fullName(), null, null, null, null, null, 0, null, null);
    }

    /**
     * @param user     {@code null} nếu không tìm thấy tài khoản
     * @param attempts {@code null} nếu học sinh chưa làm lần nào
     */
    static StudentResultRow from(SessionParticipant participant, UserSummary user, StudentAttempts attempts) {
        String username = user == null ? null : user.username();
        String fullName = user == null ? null : user.fullName();
        if (attempts == null) {
            return new StudentResultRow(participant.getStudentId(), username, fullName, participant.getJoinedAt(),
                    null, null, null, null, 0, null, null);
        }
        Attempt latest = attempts.latest();
        Attempt best = attempts.best();
        return new StudentResultRow(participant.getStudentId(), username, fullName, participant.getJoinedAt(),
                latest.getId(), latest.getStatus(), latest.getStartedAt(), latest.getSubmittedAt(), attempts.count(),
                best == null ? null : best.getCorrectCount(), best == null ? null : best.getScore());
    }
}
