package vn.exampractice.classroom.internal;

import java.time.Instant;
import java.util.Locale;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import vn.exampractice.shared.error.BusinessException;

/**
 * Lớp học của một giáo viên trong bảng {@code class_classroom} (ADR-0037).
 *
 * <p>Xóa lớp là lưu trữ ({@code archivedAt}); lớp đã lưu trữ chỉ còn xem được, mọi thao tác báo
 * {@code CLASSROOM_ARCHIVED}. Thành viên là thực thể riêng ({@link ClassMember}), không phải danh sách con.
 */
@Entity
@Table(name = "class_classroom")
class Classroom {

    static final int MAX_NAME_LENGTH = 100;
    /** Khác độ dài mã kỳ thi (6 ký tự) để học sinh không nhập nhầm. */
    static final int JOIN_CODE_LENGTH = 8;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "teacher_id", nullable = false, updatable = false)
    private Long teacherId;

    @Column(nullable = false, length = MAX_NAME_LENGTH)
    private String name;

    /** Cột {@code CHAR(8)}; {@code @JdbcTypeCode} để Hibernate không coi là VARCHAR khi kiểm tra schema. */
    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "join_code", nullable = false, unique = true, length = JOIN_CODE_LENGTH)
    private String joinCode;

    /** Có nhận thành viên mới bằng mã không. */
    @Column(name = "join_open", nullable = false)
    private boolean joinOpen;

    /** Rỗng là lớp đang dùng. */
    @Column(name = "archived_at")
    private Instant archivedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    /** Chỉ dành cho JPA. */
    protected Classroom() {
    }

    private Classroom(Long teacherId, Instant now) {
        this.teacherId = teacherId;
        this.createdAt = now;
    }

    /** Lớp mới, nhận thành viên ngay. */
    static Classroom create(Long teacherId, String name, String joinCode, Instant now) {
        Classroom classroom = new Classroom(Objects.requireNonNull(teacherId, "teacherId"),
                Objects.requireNonNull(now, "now"));
        classroom.name = normalizeName(name);
        classroom.joinCode = requireValidCode(joinCode);
        classroom.joinOpen = true;
        return classroom;
    }

    void rename(String name) {
        requireNotArchived();
        this.name = normalizeName(name);
    }

    /** Đổi mã lớp; mã cũ hết dùng được, người đã vào lớp không bị ảnh hưởng. */
    void changeJoinCode(String joinCode) {
        requireNotArchived();
        this.joinCode = requireValidCode(joinCode);
    }

    void lockJoin() {
        requireNotArchived();
        this.joinOpen = false;
    }

    void unlockJoin() {
        requireNotArchived();
        this.joinOpen = true;
    }

    void archive(Instant now) {
        requireNotArchived();
        this.archivedAt = Objects.requireNonNull(now, "now");
        this.joinOpen = false;
    }

    /**
     * Đưa lớp lưu trữ về đang dùng và nhận thành viên lại ngay: ai nhập mã cũ vẫn phải chờ giáo viên duyệt. Đang dùng
     * rồi thì không đổi gì.
     */
    void unarchive() {
        if (isArchived()) {
            this.archivedAt = null;
            this.joinOpen = true;
        }
    }

    void requireNotArchived() {
        if (isArchived()) {
            throw new BusinessException(ClassroomErrorCode.CLASSROOM_ARCHIVED);
        }
    }

    boolean isArchived() {
        return archivedAt != null;
    }

    private static String normalizeName(String name) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("name must not be blank");
        }
        String trimmed = name.trim();
        if (trimmed.length() > MAX_NAME_LENGTH) {
            throw new IllegalArgumentException("name must be at most " + MAX_NAME_LENGTH + " characters");
        }
        return trimmed;
    }

    private static String requireValidCode(String code) {
        if (code == null || !code.matches("[A-Z0-9]{" + JOIN_CODE_LENGTH + "}")) {
            throw new IllegalArgumentException("joinCode must be " + JOIN_CODE_LENGTH + " characters A-Z, 0-9");
        }
        return code;
    }

    /** Trùng tên khi chỉ khác chữ hoa thường hoặc khoảng trắng: "Toán 10A1" và "toán  10a1" là một. */
    boolean hasSameName(String other) {
        return comparableName(name).equals(comparableName(other));
    }

    private static String comparableName(String name) {
        return name.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    Long getId() {
        return id;
    }

    Long getTeacherId() {
        return teacherId;
    }

    String getName() {
        return name;
    }

    String getJoinCode() {
        return joinCode;
    }

    boolean isJoinOpen() {
        return joinOpen;
    }

    Instant getCreatedAt() {
        return createdAt;
    }
}
