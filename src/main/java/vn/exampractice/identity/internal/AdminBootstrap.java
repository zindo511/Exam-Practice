package vn.exampractice.identity.internal;

import java.time.Instant;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tạo admin đầu tiên lúc khởi động, từ {@link AdminProperties} (ADR-0030).
 *
 * <ul>
 *   <li>Database đã có ADMIN thì không làm gì: đổi {@code ADMIN_PASSWORD} sau đó không có tác dụng.</li>
 *   <li>Username đã thuộc tài khoản khác thì không động vào, chỉ ghi cảnh báo.</li>
 *   <li>Username hoặc mật khẩu sai định dạng thì dừng khởi động, như khi thiếu {@code JWT_SECRET}.</li>
 * </ul>
 */
@Component
class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

    private final AdminProperties properties;
    private final UserAccountRepository repository;
    private final PasswordEncoder passwordEncoder;

    AdminBootstrap(AdminProperties properties, UserAccountRepository repository, PasswordEncoder passwordEncoder) {
        this.properties = properties;
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!properties.isConfigured() || repository.existsByRole(Role.ADMIN)) {
            return;
        }
        String username = UserAccount.normalizeUsername(properties.username());
        if (username.length() < 3 || username.length() > UserAccount.USERNAME_MAX_LENGTH
                || !username.matches(UserAccount.USERNAME_PATTERN)) {
            throw new IllegalStateException(
                    "ADMIN_USERNAME phải dài 3 đến 50 ký tự, chỉ gồm chữ cái không dấu, chữ số và . _ -");
        }
        int passwordLength = properties.password().length();
        if (passwordLength < 8 || passwordLength > 72) {
            throw new IllegalStateException("ADMIN_PASSWORD phải dài từ 8 đến 72 ký tự");
        }
        if (repository.existsByUsername(username)) {
            log.warn("Không tạo admin: username '{}' đã thuộc một tài khoản khác", username);
            return;
        }
        String fullName = properties.fullName() == null || properties.fullName().isBlank()
                ? "Quản trị viên" : properties.fullName();
        repository.save(UserAccount.createAdmin(username, passwordEncoder.encode(properties.password()), fullName,
                Instant.now()));
        log.info("Đã tạo admin đầu tiên '{}'", username);
    }
}
