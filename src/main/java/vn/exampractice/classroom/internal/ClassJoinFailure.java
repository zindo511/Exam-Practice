package vn.exampractice.classroom.internal;

import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import vn.exampractice.shared.security.JoinAttemptLimiter;

/**
 * Một lần học sinh nhập sai mã lớp (bảng {@code class_join_failure}), dùng để tạm chặn khi sai quá nhiều
 * (ADR-0037, {@link JoinAttemptLimiter}). Chỉ ghi thêm, không sửa.
 */
@Entity
@Table(name = "class_join_failure")
class ClassJoinFailure {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "student_id", nullable = false, updatable = false)
    private Long studentId;

    @Column(name = "failed_at", nullable = false, updatable = false)
    private Instant failedAt;

    /** Chỉ dành cho JPA. */
    protected ClassJoinFailure() {
    }

    ClassJoinFailure(Long studentId, Instant failedAt) {
        this.studentId = Objects.requireNonNull(studentId, "studentId");
        this.failedAt = Objects.requireNonNull(failedAt, "failedAt");
    }

    Instant getFailedAt() {
        return failedAt;
    }
}
