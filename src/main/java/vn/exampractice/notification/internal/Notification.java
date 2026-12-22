package vn.exampractice.notification.internal;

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
 * Một thông báo gửi cho một người (bảng {@code notify_notification}, ADR-0038), nói về đúng một kỳ thi hoặc một lớp.
 * {@code title} và giờ thi chép lúc tạo, sau đó kỳ thi hay lớp đổi tên thì thông báo cũ giữ nguyên.
 */
@Entity
@Table(name = "notify_notification")
class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "recipient_id", nullable = false, updatable = false)
    private Long recipientId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false, length = 30)
    private NotificationType type;

    @Column(name = "session_id", updatable = false)
    private Long sessionId;

    @Column(name = "classroom_id", updatable = false)
    private Long classroomId;

    @Column(nullable = false, updatable = false)
    private String title;

    @Column(name = "start_at", updatable = false)
    private Instant startAt;

    @Column(name = "end_at", updatable = false)
    private Instant endAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "read_at")
    private Instant readAt;

    /** Chỉ dành cho JPA. */
    protected Notification() {
    }

    private Notification(Long recipientId, NotificationType type, String title, Instant now) {
        this.recipientId = Objects.requireNonNull(recipientId, "recipientId");
        this.type = Objects.requireNonNull(type, "type");
        this.title = Objects.requireNonNull(title, "title");
        this.createdAt = Objects.requireNonNull(now, "now");
    }

    /** Thông báo về kỳ thi; {@code startAt}, {@code endAt} có thể rỗng khi loại thông báo không cần giờ thi. */
    static Notification aboutSession(Long recipientId, NotificationType type, Long sessionId, String title,
                                     Instant startAt, Instant endAt, Instant now) {
        Notification notification = new Notification(recipientId, type, title, now);
        notification.sessionId = Objects.requireNonNull(sessionId, "sessionId");
        notification.startAt = startAt;
        notification.endAt = endAt;
        return notification;
    }

    /** Thông báo về lớp học. */
    static Notification aboutClassroom(Long recipientId, NotificationType type, Long classroomId, String title,
                                       Instant now) {
        Notification notification = new Notification(recipientId, type, title, now);
        notification.classroomId = Objects.requireNonNull(classroomId, "classroomId");
        return notification;
    }

    /** Đánh dấu đã đọc; đã đọc rồi thì giữ lần đọc đầu. */
    void markRead(Instant now) {
        if (readAt == null) {
            readAt = Objects.requireNonNull(now, "now");
        }
    }

    boolean isRead() {
        return readAt != null;
    }

    Long getId() {
        return id;
    }

    Long getRecipientId() {
        return recipientId;
    }

    NotificationType getType() {
        return type;
    }

    Long getSessionId() {
        return sessionId;
    }

    Long getClassroomId() {
        return classroomId;
    }

    String getTitle() {
        return title;
    }

    Instant getStartAt() {
        return startAt;
    }

    Instant getEndAt() {
        return endAt;
    }

    Instant getCreatedAt() {
        return createdAt;
    }

    Instant getReadAt() {
        return readAt;
    }
}
