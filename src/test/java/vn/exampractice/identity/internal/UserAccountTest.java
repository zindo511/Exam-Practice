package vn.exampractice.identity.internal;

import java.time.Instant;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Unit test cho luật trong entity {@link UserAccount}. Không cần Spring hay database.
 */
class UserAccountTest {

    private static final Instant NOW = Instant.parse("2026-11-16T08:00:00Z");
    private static final String HASH = "$2a$10$abcdefghijklmnopqrstuuabcdefghijklmnopqrstuvwxyz01234";

    @Test
    void register_keeps_given_data() {
        UserAccount user = UserAccount.register("hocsinh01", HASH, "Nguyễn Văn A", Role.STUDENT, NOW);

        assertThat(user.getId()).isNull();
        assertThat(user.getUsername()).isEqualTo("hocsinh01");
        assertThat(user.getPasswordHash()).isEqualTo(HASH);
        assertThat(user.getFullName()).isEqualTo("Nguyễn Văn A");
        assertThat(user.getEmail()).isNull();
        assertThat(user.getRole()).isEqualTo(Role.STUDENT);
        assertThat(user.getCreatedAt()).isEqualTo(NOW);
    }

    @Test
    void register_normalizes_username_and_trims_full_name() {
        UserAccount user = UserAccount.register("  Hoc.Sinh  ", HASH, "  Trần Thị B ", Role.TEACHER, NOW);

        assertThat(user.getUsername()).isEqualTo("hoc.sinh");
        assertThat(user.getFullName()).isEqualTo("Trần Thị B");
    }

    @Test
    void register_rejects_blank_text() {
        assertThatThrownBy(() -> UserAccount.register(" ", HASH, "A", Role.STUDENT, NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> UserAccount.register("a", null, "A", Role.STUDENT, NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> UserAccount.register("a", HASH, "", Role.STUDENT, NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void teacher_waits_for_approval_and_student_is_active() {
        assertThat(UserAccount.register("gv", HASH, "A", Role.TEACHER, NOW).getStatus())
                .isEqualTo(AccountStatus.PENDING);
        assertThat(UserAccount.register("hs", HASH, "A", Role.STUDENT, NOW).getStatus())
                .isEqualTo(AccountStatus.ACTIVE);
    }

    @Test
    void admin_cannot_register_but_can_be_created() {
        assertThatThrownBy(() -> UserAccount.register("ad", HASH, "A", Role.ADMIN, NOW))
                .isInstanceOf(IllegalArgumentException.class);

        UserAccount admin = UserAccount.createAdmin(" QuanTri ", HASH, "Quản trị", NOW);
        assertThat(admin.getUsername()).isEqualTo("quantri");
        assertThat(admin.getRole()).isEqualTo(Role.ADMIN);
        assertThat(admin.isActive()).isTrue();
    }

    @Test
    void approve_or_reject_only_pending_account() {
        UserAccount approved = UserAccount.register("gv1", HASH, "A", Role.TEACHER, NOW);
        approved.approve();
        assertThat(approved.getStatus()).isEqualTo(AccountStatus.ACTIVE);
        assertInvalidState(approved::approve);
        assertInvalidState(approved::reject);

        UserAccount rejected = UserAccount.register("gv2", HASH, "A", Role.TEACHER, NOW);
        rejected.reject();
        assertThat(rejected.getStatus()).isEqualTo(AccountStatus.LOCKED);
    }

    @Test
    void lock_active_and_unlock_locked_account() {
        UserAccount user = UserAccount.register("hs", HASH, "A", Role.STUDENT, NOW);

        user.lock();
        assertThat(user.getStatus()).isEqualTo(AccountStatus.LOCKED);
        assertInvalidState(user::lock);

        user.unlock();
        assertThat(user.isActive()).isTrue();
        assertInvalidState(user::unlock);
        assertInvalidState(UserAccount.register("gv", HASH, "A", Role.TEACHER, NOW)::lock);
    }

    @Test
    void change_password() {
        UserAccount user = UserAccount.register("hs", HASH, "A", Role.STUDENT, NOW);

        user.changePassword("moi");

        assertThat(user.getPasswordHash()).isEqualTo("moi");
        assertThatThrownBy(() -> user.changePassword(" ")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void update_full_name_trims_and_validates() {
        UserAccount user = UserAccount.register("hs", HASH, "Nguyễn An", Role.STUDENT, NOW);

        user.updateFullName("  Nguyễn Văn An  ");

        assertThat(user.getFullName()).isEqualTo("Nguyễn Văn An");
        assertThatThrownBy(() -> user.updateFullName("   ")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> user.updateFullName(null)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> user.updateFullName("a".repeat(UserAccount.FULL_NAME_MAX_LENGTH + 1)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void link_email_normalizes_and_validates() {
        UserAccount user = UserAccount.register("hs", HASH, "Nguyễn An", Role.STUDENT, NOW);

        user.linkEmail("  HocSinh.An@Example.COM  ");
        assertThat(user.getEmail()).isEqualTo("hocsinh.an@example.com");

        user.linkEmail("moi@example.com");
        assertThat(user.getEmail()).isEqualTo("moi@example.com");

        assertThatThrownBy(() -> user.linkEmail("   ")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> user.linkEmail(null)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> user.linkEmail("a".repeat(UserAccount.EMAIL_MAX_LENGTH) + "@b.com"))
                .isInstanceOf(IllegalArgumentException.class);
    }

    private static void assertInvalidState(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(vn.exampractice.shared.error.BusinessException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(IdentityErrorCode.INVALID_ACCOUNT_STATE));
    }

    @Test
    void register_rejects_missing_role_or_time() {
        assertThatThrownBy(() -> UserAccount.register("a", HASH, "A", null, NOW))
                .isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> UserAccount.register("a", HASH, "A", Role.STUDENT, null))
                .isInstanceOf(NullPointerException.class);
    }
}
