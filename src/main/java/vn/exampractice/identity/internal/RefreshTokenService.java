package vn.exampractice.identity.internal;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.shared.error.BusinessException;

/**
 * Cấp, xoay vòng và thu hồi refresh token (ADR-0029).
 *
 * <p>Token là 32 byte ngẫu nhiên mã hóa Base64 URL; database chỉ lưu SHA-256 của nó.
 */
@Service
class RefreshTokenService {

    private static final int TOKEN_BYTES = 32;

    private final RefreshTokenRepository repository;
    private final RefreshTokenProperties properties;
    private final SecureRandom random = new SecureRandom();

    RefreshTokenService(RefreshTokenRepository repository, RefreshTokenProperties properties) {
        this.repository = repository;
        this.properties = properties;
    }

    /** Người dùng và refresh token mới sau một lần làm mới. */
    record Rotation(Long userId, String token) {
    }

    /** Cấp token mới cho người dùng, đồng thời dọn token đã hết hạn của người đó. Trả về token gốc. */
    @Transactional
    String issue(Long userId, Instant now) {
        repository.deleteExpiredOfUser(userId, now);
        byte[] bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        repository.save(RefreshToken.issue(userId, hash(token), now, properties.ttl()));
        return token;
    }

    /**
     * Đổi token cũ lấy token mới; token cũ bị thu hồi.
     *
     * <p>Token đã thu hồi mà bị dùng lại thì có thể đã bị đánh cắp: thu hồi mọi token của người đó. Không
     * rollback khi ném lỗi để việc thu hồi này vẫn được lưu.
     *
     * @throws BusinessException {@code REFRESH_TOKEN_INVALID} khi thiếu token, token không có, đã thu hồi
     *                           hoặc đã hết hạn
     */
    @Transactional(noRollbackFor = BusinessException.class)
    Rotation rotate(String token, Instant now) {
        RefreshToken current = find(token);
        if (current.isRevoked()) {
            repository.revokeAllOfUser(current.getUserId(), now);
            throw new BusinessException(IdentityErrorCode.REFRESH_TOKEN_INVALID);
        }
        if (current.isExpired(now)) {
            throw new BusinessException(IdentityErrorCode.REFRESH_TOKEN_INVALID);
        }
        current.revoke(now);
        return new Rotation(current.getUserId(), issue(current.getUserId(), now));
    }

    /** Thu hồi mọi refresh token còn hiệu lực của một người: bị khóa, đổi mật khẩu, không còn dùng được. */
    @Transactional
    void revokeAll(Long userId, Instant now) {
        repository.revokeAllOfUser(userId, now);
    }

    /** Thu hồi khi đăng xuất. Thiếu token hay token không có thì bỏ qua. */
    @Transactional
    void revoke(String token, Instant now) {
        if (token == null || token.isBlank()) {
            return;
        }
        repository.findByTokenHash(hash(token)).ifPresent(found -> found.revoke(now));
    }

    private RefreshToken find(String token) {
        if (token == null || token.isBlank()) {
            throw new BusinessException(IdentityErrorCode.REFRESH_TOKEN_INVALID);
        }
        return repository.findByTokenHash(hash(token))
                .orElseThrow(() -> new BusinessException(IdentityErrorCode.REFRESH_TOKEN_INVALID));
    }

    static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("JVM không có SHA-256", e);
        }
    }
}
