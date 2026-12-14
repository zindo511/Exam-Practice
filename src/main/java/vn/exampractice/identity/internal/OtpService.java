package vn.exampractice.identity.internal;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.shared.error.BusinessException;

/**
 * Nghiệp vụ OTP dùng chung cho liên kết email và quên mật khẩu: cấp mã 6 chữ số, chống gửi dồn (cooldown và
 * giới hạn theo giờ), kiểm tra và đếm số lần nhập sai, đánh dấu đã dùng.
 *
 * <p>Database chỉ lưu SHA-256 gắn ngữ cảnh ({@code userId:purpose:email:code}), không lưu mã gốc.
 */
@Service
class OtpService {

    private static final int OTP_BOUND = 1_000_000;
    private static final Duration RATE_LIMIT_WINDOW = Duration.ofHours(1);
    private static final Duration RETENTION_WINDOW = Duration.ofHours(24);

    private final OtpRepository repository;
    private final OtpProperties properties;
    private final SecureRandom random = new SecureRandom();

    OtpService(OtpRepository repository, OtpProperties properties) {
        this.repository = repository;
        this.properties = properties;
    }

    /** Thời gian sống cấu hình của mã OTP, dùng để ghi rõ trong nội dung email gửi cho người dùng. */
    Duration ttl() {
        return properties.ttl();
    }

    /**
     * Cấp mã OTP 6 chữ số mới sau khi kiểm tra cooldown và giới hạn theo giờ. Mọi mã chưa dùng trước đó của cùng
     * người dùng và mục đích sẽ bị vô hiệu hóa.
     *
     * @return mã OTP 6 chữ số gốc để gửi qua email
     */
    @Transactional
    String issue(Long userId, OtpPurpose purpose, String targetEmail, Instant now) {
        String normalizedEmail = UserAccount.normalizeEmail(targetEmail);
        checkCooldown(userId, purpose, now);
        checkRateLimit(userId, purpose, now);

        repository.invalidateActive(userId, purpose, now);
        repository.deleteOlderThan(userId, now.minus(RETENTION_WINDOW));

        String rawCode = String.format("%06d", random.nextInt(OTP_BOUND));
        String codeHash = hash(userId, purpose, normalizedEmail, rawCode);
        repository.save(OtpCode.issue(userId, purpose, normalizedEmail, codeHash, now, properties.ttl()));
        return rawCode;
    }

    /**
     * Xác thực mã OTP và đánh dấu đã dùng ngay nếu khớp.
     *
     * <p>Không rollback khi ném {@link BusinessException} để số lần nhập sai ({@code failed_attempts}) và việc vô
     * hiệu hóa mã khi vượt ngưỡng vẫn được lưu xuống database.
     */
    @Transactional(noRollbackFor = BusinessException.class)
    void verifyAndConsume(Long userId, OtpPurpose purpose, String targetEmail, String rawCode, Instant now) {
        String normalizedEmail = UserAccount.normalizeEmail(targetEmail);
        OtpCode otp = repository.findTopByUserIdAndPurposeAndUsedAtIsNullOrderByCreatedAtDesc(userId, purpose)
                .orElseThrow(() -> new BusinessException(IdentityErrorCode.OTP_INVALID));
        if (otp.isExpired(now)) {
            throw new BusinessException(IdentityErrorCode.OTP_INVALID);
        }

        String candidate = rawCode == null ? "" : rawCode.trim();
        boolean matches = !candidate.isEmpty()
                && otp.getTargetEmail().equals(normalizedEmail)
                && constantTimeEquals(otp.getCodeHash(), hash(userId, purpose, normalizedEmail, candidate));

        if (!matches) {
            boolean exhausted = otp.recordFailedAttempt(properties.maxFailedAttempts(), now);
            repository.save(otp);
            throw new BusinessException(
                    exhausted ? IdentityErrorCode.OTP_ATTEMPTS_EXCEEDED : IdentityErrorCode.OTP_INVALID);
        }

        otp.markUsed(now);
        repository.save(otp);
    }

    /** Vô hiệu hóa mọi mã còn hiệu lực của một người cho mục đích chỉ định. */
    @Transactional
    void invalidateActive(Long userId, OtpPurpose purpose, Instant now) {
        repository.invalidateActive(userId, purpose, now);
    }

    private void checkCooldown(Long userId, OtpPurpose purpose, Instant now) {
        repository.findTopByUserIdAndPurposeOrderByCreatedAtDesc(userId, purpose)
                .ifPresent(latest -> {
                    if (now.isBefore(latest.getCreatedAt().plus(properties.resendCooldown()))) {
                        throw new BusinessException(IdentityErrorCode.OTP_COOLDOWN);
                    }
                });
    }

    private void checkRateLimit(Long userId, OtpPurpose purpose, Instant now) {
        long recentRequests = repository.countByUserIdAndPurposeAndCreatedAtAfter(
                userId, purpose, now.minus(RATE_LIMIT_WINDOW));
        if (recentRequests >= properties.maxRequestsPerHour()) {
            throw new BusinessException(IdentityErrorCode.OTP_RATE_LIMITED);
        }
    }

    static String hash(Long userId, OtpPurpose purpose, String normalizedEmail, String rawCode) {
        String payload = userId + ":" + purpose.name() + ":" + normalizedEmail + ":" + rawCode;
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(payload.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("JVM không có SHA-256", e);
        }
    }

    private static boolean constantTimeEquals(String a, String b) {
        return MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
    }
}
