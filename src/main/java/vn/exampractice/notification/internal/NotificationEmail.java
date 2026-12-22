package vn.exampractice.notification.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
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
 * Email của một thông báo, nằm trong hàng đợi tới khi {@link NotificationEmailJob} gửi (bảng {@code notify_email},
 * ADR-0038). Không lưu địa chỉ và nội dung: cả hai lấy lúc gửi.
 */
@Entity
@Table(name = "notify_email")
class NotificationEmail {

    /** Thời gian chờ sau lần lỗi thứ 1, 2, 3; lỗi thêm lần nữa thì thôi. */
    static final List<Duration> RETRY_DELAYS =
            List.of(Duration.ofMinutes(1), Duration.ofMinutes(5), Duration.ofMinutes(30));

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "notification_id", nullable = false, updatable = false)
    private Long notificationId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private EmailStatus status;

    /** Số lần gửi bị lỗi. */
    @Column(nullable = false)
    private int attempts;

    @Column(name = "next_attempt_at", nullable = false)
    private Instant nextAttemptAt;

    /** Quá giờ này thì email không còn ích gì nên không gửi nữa. */
    @Column(name = "expires_at", nullable = false, updatable = false)
    private Instant expiresAt;

    @Column(name = "sent_at")
    private Instant sentAt;

    /** Chỉ dành cho JPA. */
    protected NotificationEmail() {
    }

    /** Đưa email vào hàng đợi, gửi được ngay. */
    static NotificationEmail queue(Long notificationId, Instant expiresAt, Instant now) {
        NotificationEmail email = new NotificationEmail();
        email.notificationId = Objects.requireNonNull(notificationId, "notificationId");
        email.expiresAt = Objects.requireNonNull(expiresAt, "expiresAt");
        email.nextAttemptAt = Objects.requireNonNull(now, "now");
        email.status = EmailStatus.PENDING;
        return email;
    }

    /** Còn chờ gửi và chưa quá hạn. */
    boolean canSend(Instant now) {
        return status == EmailStatus.PENDING && now.isBefore(expiresAt);
    }

    /** SMTP đã nhận. Kỳ thi bị hủy đúng lúc đang gửi thì vẫn ghi là đã gửi, vì thư đã đi. */
    void markSent(Instant now) {
        status = EmailStatus.SENT;
        sentAt = Objects.requireNonNull(now, "now");
    }

    /** Gửi lỗi: hẹn lần sau, hoặc {@code FAILED} khi đã thử hết. */
    void markAttemptFailed(Instant now) {
        if (status != EmailStatus.PENDING) {
            return;
        }
        attempts++;
        if (attempts > RETRY_DELAYS.size()) {
            status = EmailStatus.FAILED;
        } else {
            nextAttemptAt = now.plus(RETRY_DELAYS.get(attempts - 1));
        }
    }

    /** Không gửi nữa. */
    void skip() {
        if (status == EmailStatus.PENDING) {
            status = EmailStatus.SKIPPED;
        }
    }

    Long getId() {
        return id;
    }

    Long getNotificationId() {
        return notificationId;
    }

    EmailStatus getStatus() {
        return status;
    }

    int getAttempts() {
        return attempts;
    }

    Instant getNextAttemptAt() {
        return nextAttemptAt;
    }

    Instant getExpiresAt() {
        return expiresAt;
    }

    Instant getSentAt() {
        return sentAt;
    }
}
