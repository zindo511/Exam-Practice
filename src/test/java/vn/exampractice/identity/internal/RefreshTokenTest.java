package vn.exampractice.identity.internal;

import java.time.Duration;
import java.time.Instant;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** Unit test cho {@link RefreshToken}: hạn dùng và thu hồi. */
class RefreshTokenTest {

    private static final Instant NOW = Instant.parse("2026-12-08T08:00:00Z");

    private final RefreshToken token = RefreshToken.issue(7L, "hash", NOW, Duration.ofHours(24));

    @Test
    void new_token_is_active_until_it_expires() {
        assertThat(token.isRevoked()).isFalse();
        assertThat(token.isExpired(NOW.plus(Duration.ofHours(23)))).isFalse();
        assertThat(token.isExpired(NOW.plus(Duration.ofHours(24)))).isTrue();
    }

    @Test
    void revoking_twice_keeps_first_time() {
        token.revoke(NOW.plusSeconds(10));
        token.revoke(NOW.plusSeconds(20));

        assertThat(token.isRevoked()).isTrue();
        assertThat(token.getRevokedAt()).isEqualTo(NOW.plusSeconds(10));
    }
}
