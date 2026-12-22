package vn.exampractice.identity.internal;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.quality.Strictness;
import vn.exampractice.identity.dto.EmailContact;
import vn.exampractice.identity.dto.UserSummary;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.withSettings;

/** Unit test cho {@link IdentityApiImpl}. */
@ExtendWith(MockitoExtension.class)
class IdentityApiImplTest {

    @Mock
    private UserAccountRepository repository;

    @InjectMocks
    private IdentityApiImpl api;

    @Test
    void returns_users_by_id_and_leaves_out_unknown_ids() {
        UserAccount alice = account(11L, "alice", "Nguyễn Alice");
        when(repository.findAllById(List.of(11L, 99L))).thenReturn(List.of(alice));

        Map<Long, UserSummary> users = api.findUsers(List.of(11L, 99L));

        assertThat(users).containsExactly(Map.entry(11L, new UserSummary(11L, "alice", "Nguyễn Alice")));
    }

    @Test
    void empty_ids_do_not_query_the_database() {
        assertThat(api.findUsers(List.of())).isEmpty();
        verifyNoInteractions(repository);
    }

    @Test
    void email_contact_needs_an_active_account_with_linked_email() {
        UserAccount linked = contact(AccountStatus.ACTIVE, "alice@example.com");
        UserAccount unlinked = contact(AccountStatus.ACTIVE, null);
        UserAccount locked = contact(AccountStatus.LOCKED, "khoa@example.com");
        when(repository.findById(11L)).thenReturn(Optional.of(linked));
        when(repository.findById(12L)).thenReturn(Optional.of(unlinked));
        when(repository.findById(13L)).thenReturn(Optional.of(locked));

        assertThat(api.findEmailContact(11L)).contains(new EmailContact("Nguyễn Alice", "alice@example.com"));
        assertThat(api.findEmailContact(12L)).isEmpty();
        assertThat(api.findEmailContact(13L)).isEmpty();
        assertThat(api.findEmailContact(99L)).isEmpty();
    }

    private static UserAccount contact(AccountStatus status, String email) {
        UserAccount account = mock(UserAccount.class, withSettings().strictness(Strictness.LENIENT));
        when(account.getStatus()).thenReturn(status);
        when(account.getEmail()).thenReturn(email);
        when(account.getFullName()).thenReturn("Nguyễn Alice");
        return account;
    }

    private static UserAccount account(Long id, String username, String fullName) {
        UserAccount account = mock(UserAccount.class);
        when(account.getId()).thenReturn(id);
        when(account.getUsername()).thenReturn(username);
        when(account.getFullName()).thenReturn(fullName);
        return account;
    }
}
