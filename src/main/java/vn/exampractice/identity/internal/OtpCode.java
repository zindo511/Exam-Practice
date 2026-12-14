package vn.exampractice.identity.internal;

import java.time.Duration;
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
 * Một mã OTP trong bảng {@code identity_otp}.
 *
 * <p>Chỉ lưu SHA-256 của mã OTP, không lưu mã gốc. Không có setter (ADR-0008): đổi trạng thái qua
 * {@link #recordFailedAttempt(int, Instant)} và {@link #markUsed(Instant)}.
 */
@Entity
@Table(name = "identity_otp")
class OtpCode {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, updatable = false)
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30, updatable = false)
    private OtpPurpose purpose;

    @Column(name = "target_email", nullable = false, length = UserAccount.EMAIL_MAX_LENGTH, updatable = false)
    private String targetEmail;

    @Column(name = "code_hash", nullable = false, length = 64, updatable = false)
    private String codeHash;

    @Column(name = "failed_attempts", nullable = false)
    private int failedAttempts;

    @Column(name = "expires_at", nullable = false, updatable = false)
    private Instant expiresAt;

    @Column(name = "used_at")
    private Instant usedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    /** Chỉ dành cho JPA. */
    protected OtpCode() {
    }

    private OtpCode(Long userId, OtpPurpose purpose, String targetEmail, String codeHash, Instant createdAt,
                    Instant expiresAt) {
        this.userId = userId;
        this.purpose = purpose;
        this.targetEmail = targetEmail;
        this.codeHash = codeHash;
        this.failedAttempts = 0;
        this.createdAt = createdAt;
        this.expiresAt = expiresAt;
    }

    /**
     * @param codeHash SHA-256 của mã OTP, <b>không phải</b> mã gốc
     * @param now      thời điểm cấp, truyền vào để test kiểm soát được thời gian
     */
    static OtpCode issue(Long userId, OtpPurpose purpose, String targetEmail, String codeHash, Instant now,
                         Duration ttl) {
        Objects.requireNonNull(now, "now");
        Objects.requireNonNull(ttl, "ttl");
        if (ttl.isZero() || ttl.isNegative()) {
            throw new IllegalArgumentException("ttl must be positive");
        }
        return new OtpCode(
                Objects.requireNonNull(userId, "userId"),
                Objects.requireNonNull(purpose, "purpose"),
                UserAccount.normalizeEmail(targetEmail),
                requireText(codeHash, "codeHash"),
                now,
                now.plus(ttl));
    }

    boolean isUsed() {
        return usedAt != null;
    }

    boolean isExpired(Instant now) {
        return !Objects.requireNonNull(now, "now").isBefore(expiresAt);
    }

    /**
     * Ghi nhận một lần nhập sai mã. Khi chạm ngưỡng {@code maxFailedAttempts}, mã bị vô hiệu hóa ngay
     * ({@code usedAt = now}) để chặn dò mã.
     *
     * @return {@code true} nếu mã vừa vượt ngưỡng và bị vô hiệu hóa
     */
    boolean recordFailedAttempt(int maxFailedAttempts, Instant now) {
        if (maxFailedAttempts <= 0) {
            throw new IllegalArgumentException("maxFailedAttempts must be positive");
        }
        Objects.requireNonNull(now, "now");
        failedAttempts++;
        if (failedAttempts >= maxFailedAttempts) {
            markUsed(now);
            return true;
        }
        return false;
    }

    /** Đánh dấu mã đã dùng (hoặc đã vô hiệu hóa); giữ nguyên thời điểm đánh dấu đầu tiên. */
    void markUsed(Instant now) {
        if (usedAt == null) {
            usedAt = Objects.requireNonNull(now, "now");
        }
    }

    private static String requireText(String value, String name) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(name + " must not be blank");
        }
        return value;
    }

    Long getId() {
        return id;
    }

    Long getUserId() {
        return userId;
    }

    OtpPurpose getPurpose() {
        return purpose;
    }

    String getTargetEmail() {
        return targetEmail;
    }

    String getCodeHash() {
        return codeHash;
    }

    int getFailedAttempts() {
        return failedAttempts;
    }

    Instant getExpiresAt() {
        return expiresAt;
    }

    Instant getUsedAt() {
        return usedAt;
    }

    Instant getCreatedAt() {
        return createdAt;
    }
}
