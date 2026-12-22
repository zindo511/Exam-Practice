package vn.exampractice.notification.internal;

import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Lựa chọn nhận email của một người (bảng {@code notify_preference}). Chưa có dòng nghĩa là nhận email. */
@Entity
@Table(name = "notify_preference")
class NotificationPreference {

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(name = "email_enabled", nullable = false)
    private boolean emailEnabled;

    /** Chỉ dành cho JPA. */
    protected NotificationPreference() {
    }

    NotificationPreference(Long userId, boolean emailEnabled) {
        this.userId = Objects.requireNonNull(userId, "userId");
        this.emailEnabled = emailEnabled;
    }

    boolean isEmailEnabled() {
        return emailEnabled;
    }

    Long getUserId() {
        return userId;
    }
}
