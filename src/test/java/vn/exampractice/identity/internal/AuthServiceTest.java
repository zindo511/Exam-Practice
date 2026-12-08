package vn.exampractice.identity.internal;

import java.time.Instant;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.error.CommonErrorCode;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

/**
 * Unit test cho {@link AuthService}: đăng nhập, làm mới phiên, người đang đăng nhập. Đăng ký và luồng HTTP đầy đủ
 * xem {@link AuthControllerTest}.
 */
@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserAccountRepository repository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    @Mock
    private RefreshTokenService refreshTokenService;

    @InjectMocks
    private AuthService service;

    @Test
    void login_gives_access_token_and_refresh_token() {
        UserAccount an = UserAccount.register("an", "hash", "Nguyễn An", Role.STUDENT, Instant.now());
        when(repository.findByUsername("an")).thenReturn(Optional.of(an));
        when(passwordEncoder.matches("mat-khau", "hash")).thenReturn(true);
        when(jwtService.issue(an.getId(), Role.STUDENT)).thenReturn("access");
        when(jwtService.expirationSeconds()).thenReturn(900L);
        when(refreshTokenService.issue(eq(an.getId()), any())).thenReturn("refresh");

        AuthService.Tokens tokens = service.login(new LoginRequest("An", "mat-khau"));

        assertThat(tokens.accessToken()).isEqualTo(TokenResponse.bearer("access", 900));
        assertThat(tokens.refreshToken()).isEqualTo("refresh");
    }

    @Test
    void refresh_gives_new_tokens_with_current_role() {
        UserAccount an = UserAccount.register("an", "hash", "Nguyễn An", Role.TEACHER, Instant.now());
        when(refreshTokenService.rotate(eq("cu"), any())).thenReturn(new RefreshTokenService.Rotation(9L, "moi"));
        when(repository.findById(9L)).thenReturn(Optional.of(an));
        when(jwtService.issue(an.getId(), Role.TEACHER)).thenReturn("access");
        when(jwtService.expirationSeconds()).thenReturn(900L);

        AuthService.Tokens tokens = service.refresh("cu");

        assertThat(tokens.accessToken().accessToken()).isEqualTo("access");
        assertThat(tokens.refreshToken()).isEqualTo("moi");
    }

    @Test
    void refresh_for_missing_account_is_invalid() {
        when(refreshTokenService.rotate(eq("cu"), any())).thenReturn(new RefreshTokenService.Rotation(9L, "moi"));
        when(repository.findById(9L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.refresh("cu"))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(IdentityErrorCode.REFRESH_TOKEN_INVALID));
    }

    @Test
    void current_user_has_name_and_role() {
        UserAccount an = UserAccount.register("an", "hash", "Nguyễn An", Role.STUDENT, Instant.now());
        when(repository.findById(9L)).thenReturn(Optional.of(an));

        UserResponse response = service.currentUser(9L);

        assertThat(response.username()).isEqualTo("an");
        assertThat(response.fullName()).isEqualTo("Nguyễn An");
        assertThat(response.role()).isEqualTo(Role.STUDENT);
    }

    @Test
    void missing_account_is_unauthenticated() {
        when(repository.findById(9L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.currentUser(9L))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(CommonErrorCode.UNAUTHENTICATED));
    }
}
