package vn.exampractice.identity.internal;

import java.time.Instant;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import vn.exampractice.TestcontainersConfiguration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Kiểm tra {@link UserAccountRepository} trên PostgreSQL thật (ADR-0014): entity lưu và đọc lại
 * đúng, truy vấn theo username, và ràng buộc {@code UNIQUE} của migration.
 *
 * <p>{@code @DataJpaTest} chỉ khởi động phần JPA và Flyway; mỗi test chạy trong một transaction
 * được rollback khi kết thúc, nên các test không ảnh hưởng nhau.
 */
@DataJpaTest
@Import(TestcontainersConfiguration.class)
class UserAccountRepositoryTest {

    private static final Instant NOW = Instant.parse("2026-11-16T08:00:00Z");
    private static final String HASH = "$2a$10$abcdefghijklmnopqrstuuabcdefghijklmnopqrstuvwxyz01234";

    @Autowired
    private UserAccountRepository repository;

    @Test
    void saves_and_reads_back_all_fields() {
        UserAccount saved = repository.saveAndFlush(
                UserAccount.register("giaovien01", HASH, "Lê Văn C", Role.TEACHER, NOW));

        UserAccount found = repository.findByUsername("giaovien01").orElseThrow();

        assertThat(found.getId()).isEqualTo(saved.getId()).isNotNull();
        assertThat(found.getPasswordHash()).isEqualTo(HASH);
        assertThat(found.getFullName()).isEqualTo("Lê Văn C");
        assertThat(found.getRole()).isEqualTo(Role.TEACHER);
        assertThat(found.getStatus()).isEqualTo(AccountStatus.PENDING);
        assertThat(found.getCreatedAt()).isEqualTo(NOW);
    }

    @Test
    void search_filters_by_role_status_and_keyword() {
        repository.saveAndFlush(UserAccount.register("hs.an", HASH, "Nguyễn An", Role.STUDENT, NOW));
        repository.saveAndFlush(UserAccount.register("gv.binh", HASH, "Trần Bình", Role.TEACHER, NOW));
        repository.saveAndFlush(UserAccount.createAdmin("quantri", HASH, "Quản trị", NOW));
        Pageable all = PageRequest.of(0, 20);

        assertThat(repository.search(null, null, "%", all).getContent()).extracting(UserAccount::getUsername)
                .contains("hs.an", "gv.binh", "quantri");
        assertThat(repository.search(Role.TEACHER, AccountStatus.PENDING, "%", all).getContent())
                .extracting(UserAccount::getUsername).containsExactly("gv.binh");
        assertThat(repository.search(null, null, "%bình%", all).getContent())
                .extracting(UserAccount::getUsername).containsExactly("gv.binh");
        assertThat(repository.existsByRole(Role.ADMIN)).isTrue();
    }

    @Test
    void finds_by_normalized_username_only() {
        repository.saveAndFlush(UserAccount.register("HocSinh", HASH, "A", Role.STUDENT, NOW));

        assertThat(repository.existsByUsername("hocsinh")).isTrue();
        assertThat(repository.findByUsername(UserAccount.normalizeUsername(" HOCSINH "))).isPresent();
        assertThat(repository.existsByUsername("khong-co")).isFalse();
    }

    @Test
    void database_rejects_duplicate_username() {
        repository.saveAndFlush(UserAccount.register("trung", HASH, "A", Role.STUDENT, NOW));

        assertThatThrownBy(() -> repository.saveAndFlush(
                UserAccount.register("Trung", HASH, "B", Role.TEACHER, NOW)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void database_rejects_duplicate_email_but_allows_multiple_null_emails() {
        UserAccount a = repository.saveAndFlush(UserAccount.register("user.a", HASH, "A", Role.STUDENT, NOW));
        UserAccount b = repository.saveAndFlush(UserAccount.register("user.b", HASH, "B", Role.STUDENT, NOW));
        assertThat(a.getEmail()).isNull();
        assertThat(b.getEmail()).isNull();

        a.linkEmail("  Shared@Example.com ");
        repository.saveAndFlush(a);

        b.linkEmail("shared@example.com");
        assertThatThrownBy(() -> repository.saveAndFlush(b))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
