package vn.exampractice.proctoring.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import vn.exampractice.examination.dto.AttemptState;
import vn.exampractice.examination.dto.AttemptSummary;

/**
 * Tín hiệu heartbeat mới nhất của một bài làm (bảng {@code proctor_presence}, ADR-0031). Mỗi bài làm tối đa
 * một dòng, khóa chính là {@code attempt_id} (ID của {@code exam_attempt}, không foreign key — ADR-0007).
 *
 * <p>Trạng thái kết nối ({@link ConnectionStatus}) luôn tính lúc đọc từ {@link #lastSeenAt} so với giờ server,
 * không cần job chạy nền và không ghi dòng vi phạm vào {@code proctor_event}.
 */
@Entity
@Table(name = "proctor_presence")
class ProctorPresence {

    /** Quá 45 giây (lỡ 3 nhịp 15 giây liên tiếp) không thấy tín hiệu thì coi là mất kết nối. */
    static final Duration OFFLINE_AFTER = Duration.ofSeconds(45);

    @Id
    @Column(name = "attempt_id", nullable = false, updatable = false)
    private Long attemptId;

    @Column(name = "session_id", nullable = false, updatable = false)
    private Long sessionId;

    @Column(name = "student_id", nullable = false, updatable = false)
    private Long studentId;

    @Column(name = "last_seen_at", nullable = false)
    private Instant lastSeenAt;

    /** Thứ tự câu học sinh đang mở trên màn hình (từ 1); rỗng nếu trình duyệt không gửi. */
    @Column(name = "current_question")
    private Integer currentQuestion;

    /** Chỉ dành cho JPA. */
    protected ProctorPresence() {
    }

    private ProctorPresence(Long attemptId, Long sessionId, Long studentId, Instant lastSeenAt, Integer currentQuestion) {
        this.attemptId = attemptId;
        this.sessionId = sessionId;
        this.studentId = studentId;
        this.lastSeenAt = lastSeenAt;
        this.currentQuestion = currentQuestion;
    }

    static ProctorPresence of(Long attemptId, Long sessionId, Long studentId, Instant lastSeenAt,
                              Integer currentQuestion) {
        Objects.requireNonNull(attemptId, "attemptId");
        Objects.requireNonNull(sessionId, "sessionId");
        Objects.requireNonNull(studentId, "studentId");
        Objects.requireNonNull(lastSeenAt, "lastSeenAt");
        if (currentQuestion != null && currentQuestion < 1) {
            throw new IllegalArgumentException("currentQuestion must be at least 1");
        }
        return new ProctorPresence(attemptId, sessionId, studentId, lastSeenAt, currentQuestion);
    }

    /**
     * Tính trạng thái kết nối lúc đọc cho một dòng trên màn giám sát:
     * <ul>
     *   <li>Kỳ thi tắt giám sát hoặc bài không còn {@code IN_PROGRESS}: trả {@code null}.</li>
     *   <li>Đã từng có heartbeat: so {@code lastSeenAt} với {@code now}; quá {@link #OFFLINE_AFTER} là {@code OFFLINE}.</li>
     *   <li>Chưa có heartbeat nào: chờ {@link #OFFLINE_AFTER} tính từ {@code startedAt} cho nhịp đầu tiên; quá hạn vẫn im lặng
     *       thì báo {@code OFFLINE} (phát hiện rớt mạng ngay lúc vào hoặc chặn API giám sát).</li>
     * </ul>
     */
    static ConnectionStatus statusOf(AttemptSummary attempt, ProctorPresence presence, boolean proctored, Instant now) {
        Objects.requireNonNull(attempt, "attempt");
        Objects.requireNonNull(now, "now");
        if (!proctored || attempt.status() != AttemptState.IN_PROGRESS) {
            return null;
        }
        Instant reference = presence != null ? presence.getLastSeenAt() : attempt.startedAt();
        if (reference == null) {
            return ConnectionStatus.OFFLINE;
        }
        return Duration.between(reference, now).compareTo(OFFLINE_AFTER) > 0
                ? ConnectionStatus.OFFLINE
                : ConnectionStatus.ONLINE;
    }

    Long getAttemptId() {
        return attemptId;
    }

    Long getSessionId() {
        return sessionId;
    }

    Long getStudentId() {
        return studentId;
    }

    Instant getLastSeenAt() {
        return lastSeenAt;
    }

    Integer getCurrentQuestion() {
        return currentQuestion;
    }
}
