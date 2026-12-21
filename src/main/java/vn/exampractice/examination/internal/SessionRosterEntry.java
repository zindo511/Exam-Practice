package vn.exampractice.examination.internal;

import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Một học sinh trong danh sách được giao, chụp lúc đóng kỳ thi (bảng {@code exam_session_roster}, ADR-0037). Lớp
 * đổi người sau đó không làm đổi danh sách này. Chỉ ghi một lần, không sửa.
 */
@Entity
@Table(name = "exam_session_roster")
class SessionRosterEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "session_id", nullable = false, updatable = false)
    private Long sessionId;

    @Column(name = "classroom_id", nullable = false, updatable = false)
    private Long classroomId;

    @Column(name = "student_id", nullable = false, updatable = false)
    private Long studentId;

    /** Chỉ dành cho JPA. */
    protected SessionRosterEntry() {
    }

    SessionRosterEntry(Long sessionId, Long classroomId, Long studentId) {
        this.sessionId = Objects.requireNonNull(sessionId, "sessionId");
        this.classroomId = Objects.requireNonNull(classroomId, "classroomId");
        this.studentId = Objects.requireNonNull(studentId, "studentId");
    }

    Long getSessionId() {
        return sessionId;
    }

    Long getClassroomId() {
        return classroomId;
    }

    Long getStudentId() {
        return studentId;
    }
}
