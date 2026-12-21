package vn.exampractice.proctoring.internal;

import java.time.Instant;

import vn.exampractice.examination.dto.AttemptState;
import vn.exampractice.examination.dto.AttemptSummary;
import vn.exampractice.identity.dto.UserSummary;

/**
 * Một dòng trên bảng giám sát: một học sinh đã tham gia kỳ thi, hoặc được giao qua lớp mà chưa vào.
 *
 * @param username         rỗng nếu không tìm thấy tài khoản
 * @param fullName         rỗng nếu không tìm thấy tài khoản
 * @param attemptId        rỗng nếu chưa bắt đầu làm bài
 * @param startedAt        rỗng nếu chưa bắt đầu làm bài
 * @param deadline         rỗng nếu chưa bắt đầu làm bài
 * @param submittedAt      rỗng khi bài chưa kết thúc
 * @param violationCount   số lần rời tab và thoát toàn màn hình
 * @param connectionStatus trạng thái kết nối từ heartbeat (ADR-0031); rỗng khi tắt giám sát hoặc bài không còn {@code IN_PROGRESS}
 * @param lastSeenAt       thời điểm heartbeat gần nhất; rỗng nếu chưa có tín hiệu hoặc {@code connectionStatus} rỗng
 * @param currentQuestion  thứ tự câu học sinh đang xem (từ 1); rỗng nếu chưa có hoặc {@code connectionStatus} rỗng
 */
record MonitorRow(
        Long studentId,
        String username,
        String fullName,
        Long attemptId,
        AttemptState status,
        int answeredCount,
        Instant startedAt,
        Instant deadline,
        Instant submittedAt,
        long violationCount,
        ConnectionStatus connectionStatus,
        Instant lastSeenAt,
        Integer currentQuestion) {

    /**
     * @param user     {@code null} nếu không tìm thấy tài khoản
     * @param presence {@code null} nếu học sinh chưa từng gửi heartbeat
     */
    static MonitorRow from(AttemptSummary attempt, UserSummary user, long violationCount,
                           ConnectionStatus connectionStatus, ProctorPresence presence) {
        String username = user == null ? null : user.username();
        String fullName = user == null ? null : user.fullName();
        Instant lastSeenAt = connectionStatus != null && presence != null ? presence.getLastSeenAt() : null;
        Integer currentQuestion = connectionStatus != null && presence != null ? presence.getCurrentQuestion() : null;
        return new MonitorRow(attempt.studentId(), username, fullName, attempt.attemptId(), attempt.status(),
                attempt.answeredCount(), attempt.startedAt(), attempt.deadline(), attempt.submittedAt(),
                violationCount, connectionStatus, lastSeenAt, currentQuestion);
    }
}
