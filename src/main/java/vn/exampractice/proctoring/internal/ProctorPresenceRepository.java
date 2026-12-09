package vn.exampractice.proctoring.internal;

import java.time.Instant;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Tín hiệu heartbeat của module proctoring (ADR-0031). */
interface ProctorPresenceRepository extends JpaRepository<ProctorPresence, Long> {

    /** Lấy trạng thái heartbeat của cả lớp trong một truy vấn. */
    List<ProctorPresence> findBySessionId(Long sessionId);

    /**
     * Ghi hoặc cập nhật tín hiệu mới nhất của một bài làm. Dùng {@code ON CONFLICT} của PostgreSQL để hai nhịp
     * gửi sát nhau (ví dụ vừa mở trang vừa chuyển tab) không bao giờ đụng lỗi trùng khóa chính.
     */
    @Modifying
    @Query(value = """
            INSERT INTO proctor_presence (attempt_id, session_id, student_id, last_seen_at, current_question)
            VALUES (:attemptId, :sessionId, :studentId, :lastSeenAt, :currentQuestion)
            ON CONFLICT (attempt_id) DO UPDATE
            SET last_seen_at = EXCLUDED.last_seen_at,
                current_question = EXCLUDED.current_question
            """, nativeQuery = true)
    void upsert(@Param("attemptId") Long attemptId,
                @Param("sessionId") Long sessionId,
                @Param("studentId") Long studentId,
                @Param("lastSeenAt") Instant lastSeenAt,
                @Param("currentQuestion") Integer currentQuestion);
}
