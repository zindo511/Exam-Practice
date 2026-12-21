package vn.exampractice.examination.internal;

import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Một lớp được giao kỳ thi (bảng {@code exam_session_class}, ADR-0037). {@code classroomId} là ID của module
 * classroom, chỉ lưu số (ADR-0007); tên lớp chép lúc giao.
 */
@Entity
@Table(name = "exam_session_class")
class SessionClass {

    static final int MAX_NAME_LENGTH = 100;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "session_id", nullable = false, updatable = false)
    private Long sessionId;

    @Column(name = "classroom_id", nullable = false, updatable = false)
    private Long classroomId;

    @Column(name = "classroom_name", nullable = false, updatable = false, length = MAX_NAME_LENGTH)
    private String classroomName;

    /** Chỉ dành cho JPA. */
    protected SessionClass() {
    }

    SessionClass(Long sessionId, Long classroomId, String classroomName) {
        this.sessionId = Objects.requireNonNull(sessionId, "sessionId");
        this.classroomId = Objects.requireNonNull(classroomId, "classroomId");
        this.classroomName = Objects.requireNonNull(classroomName, "classroomName");
    }

    Long getSessionId() {
        return sessionId;
    }

    Long getClassroomId() {
        return classroomId;
    }

    String getClassroomName() {
        return classroomName;
    }
}
