package vn.exampractice.identity.internal;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Unit test cho {@link AdminBootstrap}: tạo admin đầu tiên từ biến môi trường (ADR-0030). */
@ExtendWith(MockitoExtension.class)
class AdminBootstrapTest {

    @Mock
    private UserAccountRepository repository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Test
    void creates_first_admin_when_none_exists() {
        when(repository.existsByRole(Role.ADMIN)).thenReturn(false);
        when(repository.existsByUsername("quantri")).thenReturn(false);
        when(passwordEncoder.encode("mat-khau-admin")).thenReturn("hash");

        bootstrap(" QuanTri ", "mat-khau-admin", null).run(null);

        ArgumentCaptor<UserAccount> saved = ArgumentCaptor.forClass(UserAccount.class);
        verify(repository).save(saved.capture());
        assertThat(saved.getValue().getUsername()).isEqualTo("quantri");
        assertThat(saved.getValue().getRole()).isEqualTo(Role.ADMIN);
        assertThat(saved.getValue().getPasswordHash()).isEqualTo("hash");
        assertThat(saved.getValue().getFullName()).isEqualTo("Quản trị viên");
    }

    @Test
    void does_nothing_without_config_or_when_admin_exists() {
        bootstrap("", "mat-khau-admin", null).run(null);
        bootstrap("quantri", null, null).run(null);
        when(repository.existsByRole(Role.ADMIN)).thenReturn(true);
        bootstrap("quantri", "mat-khau-admin", null).run(null);

        verify(repository, never()).save(any());
    }

    @Test
    void does_not_touch_existing_account_with_same_username() {
        when(repository.existsByRole(Role.ADMIN)).thenReturn(false);
        when(repository.existsByUsername("quantri")).thenReturn(true);

        bootstrap("quantri", "mat-khau-admin", null).run(null);

        verify(repository, never()).save(any());
    }

    @Test
    void refuses_to_start_with_invalid_username_or_password() {
        when(repository.existsByRole(Role.ADMIN)).thenReturn(false);

        assertThatThrownBy(() -> bootstrap("quan tri", "mat-khau-admin", null).run(null))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("ADMIN_USERNAME");
        assertThatThrownBy(() -> bootstrap("quantri", "ngan", null).run(null))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("ADMIN_PASSWORD");
    }

    private AdminBootstrap bootstrap(String username, String password, String fullName) {
        return new AdminBootstrap(new AdminProperties(username, password, fullName), repository, passwordEncoder);
    }
}
