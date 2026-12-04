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
 * Thư mục xếp đề trong bảng {@code design_exam_folder} (ADR-0028). Chỉ để sắp xếp, không gắn với
 * học sinh. Cha chỉ giữ bằng ID; luật của cả cây (số cấp, vòng lặp, trùng tên cùng cha) cần các thư
 * mục khác nên nằm ở {@link FolderTree} và service.
 */
@Entity
@Table(name = "design_exam_folder")
class ExamFolder {

    static final int MAX_NAME_LENGTH = 100;
    static final int MAX_DEPTH = 5;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "teacher_id", nullable = false, updatable = false)
    private Long teacherId;

    /** Rỗng là thư mục gốc. */
    @Column(name = "parent_id")
    private Long parentId;

    @Column(nullable = false, length = MAX_NAME_LENGTH)
    private String name;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Chỉ dành cho JPA. */
    protected ExamFolder() {
    }

    private ExamFolder(Long teacherId, Instant now) {
        this.teacherId = teacherId;
        this.createdAt = now;
    }

    static ExamFolder create(Long teacherId, Long parentId, String name, Instant now) {
        Objects.requireNonNull(teacherId, "teacherId");
        Objects.requireNonNull(now, "now");
        ExamFolder folder = new ExamFolder(teacherId, now);
        folder.change(name, parentId, now);
        return folder;
    }

    /** Đổi tên và thư mục cha; thư mục cha mới đã được service kiểm tra trên cả cây. */
    void change(String name, Long parentId, Instant now) {
        String trimmed = normalizeName(name);
        if (parentId != null && parentId.equals(id)) {
            throw new IllegalArgumentException("a folder cannot be its own parent");
        }
        this.name = trimmed;
        this.parentId = parentId;
        this.updatedAt = Objects.requireNonNull(now, "now");
    }

    /** Tên đã cắt khoảng trắng hai đầu, 1–{@value #MAX_NAME_LENGTH} ký tự. */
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

    Long getParentId() {
        return parentId;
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
