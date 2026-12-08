package vn.exampractice.identity.internal;

import java.time.Instant;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Unit test cho {@link AdminUserService} (ADR-0030). */
@ExtendWith(MockitoExtension.class)
class AdminUserServiceTest {

    private static final Long ADMIN_ID = 1L;
    private static final Long USER_ID = 5L;

    @Mock
    private UserAccountRepository repository;

    @Mock
    private RefreshTokenService refreshTokenService;

    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private AdminUserService service;

    @Test
    void list_sorts_newest_first_and_searches_lower_case() {
        Pageable expected = PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "createdAt"));
        when(repository.search(Role.TEACHER, AccountStatus.PENDING, "%bình%", expected))
                .thenReturn(new PageImpl<>(java.util.List.of(teacher()), expected, 1));

        var page = service.list(Role.TEACHER, AccountStatus.PENDING, "  Bình ", PageRequest.of(0, 20));

        assertThat(page.totalElements()).isEqualTo(1);
        assertThat(page.content().getFirst().status()).isEqualTo(AccountStatus.PENDING);
    }

    @Test
    void list_without_keyword_matches_everything() {
        Pageable expected = PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "createdAt"));
        when(repository.search(null, null, "%", expected)).thenReturn(new PageImpl<>(java.util.List.of()));

        assertThat(service.list(null, null, " ", PageRequest.of(0, 20)).content()).isEmpty();
    }

    @Test
    void approve_pending_teacher() {
        UserAccount teacher = stored(teacher());

        assertThat(service.approve(USER_ID).status()).isEqualTo(AccountStatus.ACTIVE);
        assertThat(teacher.isActive()).isTrue();
    }

    @Test
    void reject_and_lock_revoke_sessions() {
        UserAccount teacher = stored(teacher());

        assertThat(service.reject(ADMIN_ID, USER_ID).status()).isEqualTo(AccountStatus.LOCKED);
        verify(refreshTokenService).revokeAll(eq(teacher.getId()), any(Instant.class));
    }

    @Test
    void lock_then_unlock_student() {
        stored(UserAccount.register("hs", "hash", "A", Role.STUDENT, Instant.now()));

        assertThat(service.lock(ADMIN_ID, USER_ID).status()).isEqualTo(AccountStatus.LOCKED);
        assertThat(service.unlock(USER_ID).status()).isEqualTo(AccountStatus.ACTIVE);
    }

    @Test
    void admin_cannot_lock_reject_or_change_role_of_self() {
        assertError(() -> service.lock(ADMIN_ID, ADMIN_ID), IdentityErrorCode.CANNOT_MODIFY_SELF);
        assertError(() -> service.reject(ADMIN_ID, ADMIN_ID), IdentityErrorCode.CANNOT_MODIFY_SELF);
        assertError(() -> service.changeRole(ADMIN_ID, ADMIN_ID, Role.STUDENT), IdentityErrorCode.CANNOT_MODIFY_SELF);
        verify(repository, never()).findById(any());
    }

    @Test
    void change_role() {
        stored(UserAccount.register("hs", "hash", "A", Role.STUDENT, Instant.now()));

        assertThat(service.changeRole(ADMIN_ID, USER_ID, Role.TEACHER).role()).isEqualTo(Role.TEACHER);
    }

    @Test
    void reset_password_hashes_and_revokes_sessions() {
        UserAccount student = stored(UserAccount.register("hs", "cu", "A", Role.STUDENT, Instant.now()));
        when(passwordEncoder.encode("mat-khau-moi")).thenReturn("hash-moi");

        service.resetPassword(USER_ID, "mat-khau-moi");

        assertThat(student.getPasswordHash()).isEqualTo("hash-moi");
        verify(refreshTokenService).revokeAll(eq(student.getId()), any(Instant.class));
    }

    @Test
    void unknown_user_is_404() {
        when(repository.findById(USER_ID)).thenReturn(Optional.empty());

        assertError(() -> service.approve(USER_ID), IdentityErrorCode.USER_NOT_FOUND);
    }

    @Test
    void stats_count_by_role_and_status() {
        when(repository.countByRole(Role.STUDENT)).thenReturn(30L);
        when(repository.countByRole(Role.TEACHER)).thenReturn(4L);
        when(repository.countByRole(Role.ADMIN)).thenReturn(1L);
        when(repository.countByStatus(AccountStatus.PENDING)).thenReturn(2L);
        when(repository.countByStatus(AccountStatus.LOCKED)).thenReturn(3L);

        assertThat(service.stats()).isEqualTo(new UserStatsResponse(30, 4, 1, 2, 3));
    }

    private static UserAccount teacher() {
        return UserAccount.register("gv.binh", "hash", "Trần Bình", Role.TEACHER, Instant.now());
    }

    private UserAccount stored(UserAccount user) {
        when(repository.findById(USER_ID)).thenReturn(Optional.of(user));
        return user;
    }

    private static void assertError(org.assertj.core.api.ThrowableAssert.ThrowingCallable call,
                                    IdentityErrorCode code) {
        assertThatThrownBy(call).isInstanceOfSatisfying(BusinessException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(code));
    }
}
