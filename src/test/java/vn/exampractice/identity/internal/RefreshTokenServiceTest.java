package vn.exampractice.identity.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Unit test cho {@link RefreshTokenService}: cấp, xoay vòng, phát hiện dùng lại và thu hồi (ADR-0029). */
@ExtendWith(MockitoExtension.class)
class RefreshTokenServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-08T08:00:00Z");
    private static final Duration TTL = Duration.ofHours(24);

    @Mock
    private RefreshTokenRepository repository;

    private RefreshTokenService service;

    @BeforeEach
    void setUp() {
        service = new RefreshTokenService(repository, new RefreshTokenProperties(TTL, true));
    }

    @Test
    void issue_stores_only_hash_and_cleans_expired_tokens() {
        String token = service.issue(7L, NOW);

        ArgumentCaptor<RefreshToken> saved = ArgumentCaptor.forClass(RefreshToken.class);
        verify(repository).save(saved.capture());
        verify(repository).deleteExpiredOfUser(7L, NOW);
        assertThat(token).hasSize(43);
        assertThat(saved.getValue().getTokenHash()).isEqualTo(RefreshTokenService.hash(token)).isNotEqualTo(token);
        assertThat(saved.getValue().getUserId()).isEqualTo(7L);
        assertThat(saved.getValue().getExpiresAt()).isEqualTo(NOW.plus(TTL));
    }

    @Test
    void issue_gives_different_tokens_each_time() {
        assertThat(service.issue(7L, NOW)).isNotEqualTo(service.issue(7L, NOW));
    }

    @Test
    void rotate_revokes_old_token_and_issues_new_one() {
        RefreshToken old = stored("cu", NOW.minusSeconds(60));

        RefreshTokenService.Rotation rotation = service.rotate("cu", NOW);

        assertThat(old.isRevoked()).isTrue();
        assertThat(rotation.userId()).isEqualTo(7L);
        assertThat(rotation.token()).isNotEqualTo("cu");
        verify(repository).save(any(RefreshToken.class));
    }

    @Test
    void reusing_revoked_token_revokes_all_tokens_of_user() {
        RefreshToken old = stored("cu", NOW.minusSeconds(60));
        old.revoke(NOW.minusSeconds(30));

        assertInvalid(() -> service.rotate("cu", NOW));

        verify(repository).revokeAllOfUser(7L, NOW);
        verify(repository, never()).save(any());
    }

    @Test
    void expired_token_is_invalid() {
        stored("cu", NOW.minus(TTL));

        assertInvalid(() -> service.rotate("cu", NOW));

        verify(repository, never()).revokeAllOfUser(anyLong(), any());
        verify(repository, never()).save(any());
    }

    @Test
    void missing_or_unknown_token_is_invalid() {
        when(repository.findByTokenHash(RefreshTokenService.hash("la"))).thenReturn(Optional.empty());

        assertInvalid(() -> service.rotate(null, NOW));
        assertInvalid(() -> service.rotate("", NOW));
        assertInvalid(() -> service.rotate("la", NOW));
    }

    @Test
    void revoke_marks_token_revoked_and_ignores_missing_token() {
        RefreshToken token = stored("cu", NOW.minusSeconds(60));
        when(repository.findByTokenHash(RefreshTokenService.hash("la"))).thenReturn(Optional.empty());

        service.revoke("cu", NOW);
        service.revoke("la", NOW);
        service.revoke(null, NOW);

        assertThat(token.isRevoked()).isTrue();
    }

    private RefreshToken stored(String token, Instant issuedAt) {
        RefreshToken stored = RefreshToken.issue(7L, RefreshTokenService.hash(token), issuedAt, TTL);
        when(repository.findByTokenHash(RefreshTokenService.hash(token))).thenReturn(Optional.of(stored));
        return stored;
    }

    private static void assertInvalid(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(BusinessException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(IdentityErrorCode.REFRESH_TOKEN_INVALID));
    }
}
