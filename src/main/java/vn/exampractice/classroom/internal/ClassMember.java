package vn.exampractice.classroom.internal;

import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Học sinh trong một lớp (bảng {@code class_member}, ADR-0037): bảng trung gian của quan hệ nhiều-nhiều giữa lớp
 * và học sinh. Mỗi học sinh một dòng trong mỗi lớp. {@code studentId} là ID của {@code identity_user}, chỉ lưu
 * số (ADR-0007).
 */
@Entity
@Table(name = "class_member")
class ClassMember {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "classroom_id", nullable = false, updatable = false)
    private Long classroomId;

    @Column(name = "student_id", nullable = false, updatable = false)
    private Long studentId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MemberStatus status;

    /** Lúc xin vào khi đang chờ duyệt; lúc được duyệt khi đã là thành viên. */
    @Column(name = "joined_at", nullable = false)
    private Instant joinedAt;

    /** Chỉ dành cho JPA. */
    protected ClassMember() {
    }

    private ClassMember(Long classroomId, Long studentId, Instant joinedAt) {
        this.classroomId = classroomId;
        this.studentId = studentId;
        this.joinedAt = joinedAt;
        this.status = MemberStatus.PENDING;
    }

    /** Học sinh nhập đúng mã lớp: chờ giáo viên duyệt. */
    static ClassMember request(Long classroomId, Long studentId, Instant now) {
        return new ClassMember(Objects.requireNonNull(classroomId, "classroomId"),
                Objects.requireNonNull(studentId, "studentId"), Objects.requireNonNull(now, "now"));
    }

    /** Từ chối yêu cầu, hoặc xóa khỏi lớp; đã xóa rồi thì không đổi gì. */
    void remove() {
        this.status = MemberStatus.REMOVED;
    }

    /** Giáo viên cho vào lớp: duyệt người đang chờ, hoặc nhận lại người đã xóa; đang trong lớp thì không đổi gì. */
    void approve(Instant now) {
        if (status == MemberStatus.PENDING) {
            this.joinedAt = Objects.requireNonNull(now, "now");
        }
        this.status = MemberStatus.ACTIVE;
    }

    boolean isRemoved() {
        return status == MemberStatus.REMOVED;
    }

    Long getId() {
        return id;
    }

    Long getClassroomId() {
        return classroomId;
    }

    Long getStudentId() {
        return studentId;
    }

    MemberStatus getStatus() {
        return status;
    }

    Instant getJoinedAt() {
        return joinedAt;
    }
}
