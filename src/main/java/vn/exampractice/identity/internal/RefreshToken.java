package vn.exampractice.identity.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Một refresh token trong bảng {@code identity_refresh_token} (database.md mục 3, ADR-0029).
 *
 * <p>Chỉ lưu SHA-256 của token, không lưu token gốc. Token dùng được khi chưa thu hồi và chưa hết hạn.
 * Mỗi lần làm mới, token cũ bị thu hồi và một token mới được cấp.
 */
@Entity
@Table(name = "identity_refresh_token")
class RefreshToken {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, updatable = false)
    private Long userId;

    @Column(name = "token_hash", nullable = false, unique = true, length = 64, updatable = false)
    private String tokenHash;

    @Column(name = "expires_at", nullable = false, updatable = false)
    private Instant expiresAt;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    /** Chỉ dành cho JPA. */
    protected RefreshToken() {
    }

    private RefreshToken(Long userId, String tokenHash, Instant createdAt, Instant expiresAt) {
        this.userId = userId;
        this.tokenHash = tokenHash;
        this.createdAt = createdAt;
        this.expiresAt = expiresAt;
    }

    /**
     * @param tokenHash SHA-256 của token, <b>không phải</b> token gốc
     * @param now       thời điểm cấp, truyền vào để test kiểm soát được thời gian
     */
    static RefreshToken issue(Long userId, String tokenHash, Instant now, Duration ttl) {
        Objects.requireNonNull(now, "now");
        return new RefreshToken(
                Objects.requireNonNull(userId, "userId"),
                Objects.requireNonNull(tokenHash, "tokenHash"),
                now,
                now.plus(Objects.requireNonNull(ttl, "ttl")));
    }

    boolean isRevoked() {
        return revokedAt != null;
    }

    boolean isExpired(Instant now) {
        return !now.isBefore(expiresAt);
    }

    /** Thu hồi; thu hồi lại token đã thu hồi thì giữ thời điểm thu hồi đầu tiên. */
    void revoke(Instant now) {
        if (revokedAt == null) {
            revokedAt = Objects.requireNonNull(now, "now");
        }
    }

    Long getId() {
        return id;
    }

    Long getUserId() {
        return userId;
    }

    String getTokenHash() {
        return tokenHash;
    }

    Instant getExpiresAt() {
        return expiresAt;
    }

    Instant getRevokedAt() {
        return revokedAt;
    }

    Instant getCreatedAt() {
        return createdAt;
    }
}
