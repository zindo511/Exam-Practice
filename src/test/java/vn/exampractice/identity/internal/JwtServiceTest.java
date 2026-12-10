package vn.exampractice.identity.internal;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Date;

import javax.crypto.SecretKey;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtBuilder;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import vn.exampractice.shared.security.AuthenticatedUser;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Unit test cho {@link JwtService}: tạo và đọc token, từ chối token hết hạn, sai chữ ký hoặc
 * sai định dạng. Không cần Spring.
 */
class JwtServiceTest {

    private static final String SECRET = "khoa-bi-mat-chi-dung-cho-test-dai-hon-32-byte-0123456789";
    private static final Duration ONE_HOUR = Duration.ofHours(1);
    private static final Duration FIVE_MINUTES = Duration.ofMinutes(5);
    private static final Instant NOW = Instant.parse("2026-11-17T08:00:00Z");
    private static final SecretKey KEY = Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));

    private final JwtService service = serviceAt(NOW, SECRET);

    @Test
    void parses_back_the_user_id_and_role_it_issued() {
        String token = service.issue(42L, Role.TEACHER);

        assertThat(service.parse(token)).contains(new AuthenticatedUser(42L, "TEACHER"));
    }

    @Test
    void stores_user_id_in_subject_claim() {
        String token = service.issue(42L, Role.TEACHER);

        Claims claims = Jwts.parser().verifyWith(KEY).clock(() -> Date.from(NOW)).build()
                .parseSignedClaims(token).getPayload();
        assertThat(claims.getSubject()).isEqualTo("42");
        assertThat(claims.get(JwtService.CLAIM_ROLE, String.class)).isEqualTo("TEACHER");
    }

    @Test
    void rejects_token_without_numeric_subject() {
        String oldFormat = signed(Jwts.builder().claim("userId", 42L).claim(JwtService.CLAIM_ROLE, "TEACHER"));
        String textSubject = signed(Jwts.builder().subject("abc").claim(JwtService.CLAIM_ROLE, "TEACHER"));

        assertThat(service.parse(oldFormat)).isEmpty();
        assertThat(service.parse(textSubject)).isEmpty();
    }

    @Test
    void reports_expiration_in_seconds() {
        assertThat(service.expirationSeconds()).isEqualTo(3600);
    }

    @Test
    void rejects_expired_token() {
        String token = service.issue(42L, Role.STUDENT);
        JwtService twoHoursLater = serviceAt(NOW.plusSeconds(7200), SECRET);

        assertThat(twoHoursLater.parse(token)).isEmpty();
    }

    @Test
    void rejects_token_signed_with_another_secret() {
        String token = serviceAt(NOW, SECRET + "-khac").issue(42L, Role.TEACHER);

        assertThat(service.parse(token)).isEmpty();
    }

    @Test
    void rejects_tampered_or_malformed_token() {
        String token = service.issue(42L, Role.STUDENT);
        String tampered = token.substring(0, token.length() - 2) + "xx";

        assertThat(service.parse(tampered)).isEmpty();
        assertThat(service.parse("khong-phai-jwt")).isEmpty();
        assertThat(service.parse("")).isEmpty();
    }

    @Test
    void refuses_to_start_with_missing_or_short_secret() {
        assertThatThrownBy(() -> serviceAt(NOW, null))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("JWT_SECRET");
        assertThatThrownBy(() -> serviceAt(NOW, "ngan-qua"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("32 byte");
    }

    @Test
    void password_reset_token_parses_only_as_reset_token_and_never_as_access_token() {
        String resetToken = service.issuePasswordResetToken(42L, "$2a$10$hash-cu");
        String accessToken = service.issue(42L, Role.STUDENT);

        assertThat(service.resetTokenExpirationSeconds()).isEqualTo(300);
        assertThat(service.parse(resetToken)).isEmpty();
        assertThat(service.parsePasswordResetToken(accessToken)).isEmpty();

        JwtService.PasswordResetClaims claims = service.parsePasswordResetToken(resetToken).orElseThrow();
        assertThat(claims.userId()).isEqualTo(42L);
        assertThat(JwtService.matchesPasswordFingerprint(claims.passwordFingerprint(), "$2a$10$hash-cu")).isTrue();
        assertThat(JwtService.matchesPasswordFingerprint(claims.passwordFingerprint(), "$2a$10$hash-moi")).isFalse();
    }

    @Test
    void password_reset_token_expires_after_reset_ttl() {
        String resetToken = service.issuePasswordResetToken(42L, "$2a$10$hash-cu");

        assertThat(serviceAt(NOW.plusSeconds(299), SECRET).parsePasswordResetToken(resetToken)).isPresent();
        assertThat(serviceAt(NOW.plusSeconds(301), SECRET).parsePasswordResetToken(resetToken)).isEmpty();
    }

    private static String signed(JwtBuilder builder) {
        return builder.issuedAt(Date.from(NOW)).expiration(Date.from(NOW.plusSeconds(3600))).signWith(KEY).compact();
    }

    private static JwtService serviceAt(Instant now, String secret) {
        return new JwtService(new JwtProperties(secret, ONE_HOUR, FIVE_MINUTES), Clock.fixed(now, ZoneOffset.UTC));
    }
}
