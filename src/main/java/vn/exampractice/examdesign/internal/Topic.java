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
 * Chuyên đề trong bảng {@code design_topic}, tầng dưới của cây phân loại câu hỏi (ADR-0035). Môn chỉ giữ
 * bằng ID, không dùng {@code @ManyToOne}; chuyên đề không chuyển sang môn khác.
 */
@Entity
@Table(name = "design_topic")
class Topic {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "subject_id", nullable = false, updatable = false)
    private Long subjectId;

    @Column(nullable = false, length = Subject.MAX_NAME_LENGTH)
    private String name;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Chỉ dành cho JPA. */
    protected Topic() {
    }

    private Topic(Long subjectId, Instant now) {
        this.subjectId = subjectId;
        this.createdAt = now;
    }

    static Topic create(Long subjectId, String name, Instant now) {
        Objects.requireNonNull(subjectId, "subjectId");
        Objects.requireNonNull(now, "now");
        Topic topic = new Topic(subjectId, now);
        topic.rename(name, now);
        return topic;
    }

    void rename(String name, Instant now) {
        this.name = Subject.normalizeName(name);
        this.updatedAt = Objects.requireNonNull(now, "now");
    }

    Long getId() {
        return id;
    }

    Long getSubjectId() {
        return subjectId;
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
