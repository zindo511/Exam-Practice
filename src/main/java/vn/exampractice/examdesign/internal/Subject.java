package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Môn học trong bảng {@code design_subject}, tầng trên của cây phân loại câu hỏi (ADR-0035). Mỗi giáo
 * viên một cây riêng. Trùng tên và "chỉ xóa khi rỗng" cần dữ liệu khác nên nằm ở {@link SubjectService}.
 */
@Entity
@Table(name = "design_subject")
class Subject {

    static final int MAX_NAME_LENGTH = 100;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "teacher_id", nullable = false, updatable = false)
    private Long teacherId;

    @Column(nullable = false, length = MAX_NAME_LENGTH)
    private String name;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Chỉ dành cho JPA. */
    protected Subject() {
    }

    private Subject(Long teacherId, Instant now) {
        this.teacherId = teacherId;
        this.createdAt = now;
    }

    static Subject create(Long teacherId, String name, Instant now) {
        Objects.requireNonNull(teacherId, "teacherId");
        Objects.requireNonNull(now, "now");
        Subject subject = new Subject(teacherId, now);
        subject.rename(name, now);
        return subject;
    }

    void rename(String name, Instant now) {
        this.name = normalizeName(name);
        this.updatedAt = Objects.requireNonNull(now, "now");
    }

    /** Tên đã cắt khoảng trắng hai đầu, 1–{@value #MAX_NAME_LENGTH} ký tự; dùng cho cả môn và chuyên đề. */
    static String normalizeName(String name) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("name must not be blank");
        }
        String trimmed = name.trim();
        if (trimmed.length() > MAX_NAME_LENGTH) {
            throw new IllegalArgumentException("name must be at most " + MAX_NAME_LENGTH + " characters");
        }
        return trimmed;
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

    Instant getCreatedAt() {
        return createdAt;
    }

    Instant getUpdatedAt() {
        return updatedAt;
    }
}
