package vn.exampractice.identity.internal;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.HexFormat;
import java.util.Optional;

import javax.crypto.SecretKey;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.JwtParser;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import io.jsonwebtoken.security.WeakKeyException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import vn.exampractice.shared.security.AuthenticatedUser;

/**
 * Tạo access token khi đăng nhập hoặc làm mới, và đọc token của mỗi request.
 *
 * <p>Token chứa ID người dùng ở claim chuẩn {@code sub} (dạng chuỗi) và claim {@code role} (ADR-0015),
 * ký bằng HMAC-SHA với {@code app.jwt.secret}. Server không lưu token: token hợp lệ khi chữ ký đúng
 * và chưa hết hạn. Token sống ngắn ({@code app.jwt.access-token-ttl}); hết hạn thì giao diện đổi refresh token
 * lấy token mới (ADR-0029).
 */
@Component
class JwtService {

    static final String CLAIM_ROLE = "role";
    static final String CLAIM_PURPOSE = "purpose";
    static final String CLAIM_PASSWORD_FINGERPRINT = "pwdFp";
    static final String PURPOSE_PASSWORD_RESET = "PASSWORD_RESET";

    private final SecretKey key;
    private final Duration expiration;
    private final Duration resetTokenExpiration;
    private final Clock clock;
    private final JwtParser parser;

    /** Thông tin đọc được từ token đặt lại mật khẩu ngắn hạn (bước 2 → bước 3 quên mật khẩu). */
    record PasswordResetClaims(Long userId, String passwordFingerprint) {
    }

    @Autowired
    JwtService(JwtProperties properties) {
        this(properties, Clock.systemUTC());
    }

    /** Cho test truyền đồng hồ cố định để kiểm tra token hết hạn. */
    JwtService(JwtProperties properties, Clock clock) {
        this.key = signingKey(properties.secret());
        this.expiration = properties.accessTokenTtl();
        this.resetTokenExpiration = properties.resetTokenTtl();
        this.clock = clock;
        this.parser = Jwts.parser()
                .verifyWith(key)
                .clock(() -> Date.from(clock.instant()))
                .build();
    }

    /** Secret thiếu hoặc quá ngắn thì báo lỗi ngay khi khởi động, thay vì lúc đăng nhập. */
    private static SecretKey signingKey(String secret) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("app.jwt.secret (JWT_SECRET) chưa được cấu hình");
        }
        try {
            return Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        } catch (WeakKeyException e) {
            throw new IllegalStateException(
                    "app.jwt.secret (JWT_SECRET) phải dài tối thiểu 32 byte; tạo bằng: openssl rand -base64 48", e);
        }
    }

    /** Tạo token cho user vừa đăng nhập. */
    String issue(Long userId, Role role) {
        Instant now = clock.instant();
        return Jwts.builder()
                .subject(userId.toString())
                .claim(CLAIM_ROLE, role.name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(expiration)))
                .signWith(key)
                .compact();
    }

    /** Thời gian sống của token tính bằng giây, để trả cho client cùng token. */
    long expirationSeconds() {
        return expiration.toSeconds();
    }

    /**
     * Đọc access token. Trả rỗng khi token sai chữ ký, sai định dạng, hết hạn, mang {@code purpose} riêng
     * (ví dụ token đặt lại mật khẩu), thiếu claim hoặc {@code sub} không phải số.
     *
     * <p>Không ném lỗi: filter để request đi tiếp như chưa đăng nhập, và Security tự trả 401 nếu
     * URL cần đăng nhập.
     */
    Optional<AuthenticatedUser> parse(String token) {
        try {
            Claims claims = parser.parseSignedClaims(token).getPayload();
            if (claims.get(CLAIM_PURPOSE, String.class) != null) {
                return Optional.empty();
            }
            String subject = claims.getSubject();
            String role = claims.get(CLAIM_ROLE, String.class);
            if (subject == null || role == null) {
                return Optional.empty();
            }
            return Optional.of(new AuthenticatedUser(Long.valueOf(subject), role));
        } catch (JwtException | IllegalArgumentException e) {
            // NumberFormatException (sub không phải số) là IllegalArgumentException.
            return Optional.empty();
        }
    }

    /**
     * Cấp token ngắn hạn sau khi xác thực OTP quên mật khẩu. Token không có {@code role}, gắn
     * {@code purpose=PASSWORD_RESET} và dấu vân tay của {@code passwordHash} hiện tại để tự hết hiệu lực ngay
     * khi mật khẩu được đổi (chỉ dùng được một lần).
     */
    String issuePasswordResetToken(Long userId, String passwordHash) {
        Instant now = clock.instant();
        return Jwts.builder()
                .subject(userId.toString())
                .claim(CLAIM_PURPOSE, PURPOSE_PASSWORD_RESET)
                .claim(CLAIM_PASSWORD_FINGERPRINT, passwordFingerprint(passwordHash))
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(resetTokenExpiration)))
                .signWith(key)
                .compact();
    }

    /** Thời gian sống của token đặt lại mật khẩu tính bằng giây. */
    long resetTokenExpirationSeconds() {
        return resetTokenExpiration.toSeconds();
    }

    /** Đọc token đặt lại mật khẩu; từ chối access token hoặc token sai mục đích, sai chữ ký, hết hạn. */
    Optional<PasswordResetClaims> parsePasswordResetToken(String token) {
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }
        try {
            Claims claims = parser.parseSignedClaims(token).getPayload();
            if (!PURPOSE_PASSWORD_RESET.equals(claims.get(CLAIM_PURPOSE, String.class))) {
                return Optional.empty();
            }
            String subject = claims.getSubject();
            String fingerprint = claims.get(CLAIM_PASSWORD_FINGERPRINT, String.class);
            if (subject == null || fingerprint == null || fingerprint.isBlank()) {
                return Optional.empty();
            }
            return Optional.of(new PasswordResetClaims(Long.valueOf(subject), fingerprint));
        } catch (JwtException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }

    static String passwordFingerprint(String passwordHash) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(passwordHash.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("JVM không có SHA-256", e);
        }
    }

    static boolean matchesPasswordFingerprint(String expectedFingerprint, String currentPasswordHash) {
        if (expectedFingerprint == null || currentPasswordHash == null) {
            return false;
        }
        String current = passwordFingerprint(currentPasswordHash);
        return MessageDigest.isEqual(
                expectedFingerprint.getBytes(StandardCharsets.UTF_8),
                current.getBytes(StandardCharsets.UTF_8));
    }
}
