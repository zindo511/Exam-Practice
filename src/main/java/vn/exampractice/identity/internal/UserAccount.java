package vn.exampractice.identity.internal;

import java.time.Instant;
import java.util.Locale;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import vn.exampractice.shared.error.BusinessException;

/**
 * Tài khoản trong bảng {@code identity_user} (database.md mục 3).
 * Đặt tên UserAccount để không trùng {@code User} của Spring Security.
 *
 * <p>Không có setter (ADR-0008): tạo mới qua {@link #register} hoặc {@link #createAdmin}; admin đổi trạng thái,
 * vai trò, mật khẩu qua các hàm hành vi (ADR-0030, state-machines.md mục 4).
 *
 * <p>Username được chuẩn hóa (bỏ khoảng trắng hai đầu, chữ thường) ngay khi tạo, để
 * {@code Hoc.Sinh} và {@code hoc.sinh} không thành hai tài khoản và đăng nhập không phân biệt
 * hoa thường.
 */
@Entity
@Table(name = "identity_user")
class UserAccount {

    static final int USERNAME_MAX_LENGTH = 50;
    static final int FULL_NAME_MAX_LENGTH = 100;
    static final int EMAIL_MAX_LENGTH = 255;
    /** Ký tự được dùng trong username; dùng chung cho form đăng ký và admin tạo từ biến môi trường. */
    static final String USERNAME_PATTERN = "^[A-Za-z0-9._-]+$";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = USERNAME_MAX_LENGTH)
    private String username;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

    @Column(name = "full_name", nullable = false, length = FULL_NAME_MAX_LENGTH)
    private String fullName;

    @Column(unique = true, length = EMAIL_MAX_LENGTH)
    private String email;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Role role;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private AccountStatus status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    /** Chỉ dành cho JPA. */
    protected UserAccount() {
    }

    private UserAccount(String username, String passwordHash, String fullName, Role role, AccountStatus status,
                        Instant createdAt) {
        this.username = username;
        this.passwordHash = passwordHash;
        this.fullName = fullName;
        this.role = role;
        this.status = status;
        this.createdAt = createdAt;
    }

    /**
     * Tạo tài khoản mới khi đăng ký. Giáo viên phải chờ admin duyệt ({@code PENDING}), học sinh dùng được ngay.
     * Không tạo được ADMIN: admin chỉ tạo qua {@link #createAdmin}.
     *
     * <p>Định dạng đầu vào đã được kiểm tra ở DTO request; ở đây chỉ chặn dữ liệu rỗng để entity không bao giờ
     * ở trạng thái sai, dù được gọi từ đâu.
     *
     * @param passwordHash mật khẩu <b>đã băm</b> (BCrypt), không bao giờ là mật khẩu gốc
     * @param now          thời điểm tạo, truyền vào để test kiểm soát được thời gian
     */
    static UserAccount register(String username, String passwordHash, String fullName, Role role, Instant now) {
        if (Objects.requireNonNull(role, "role") == Role.ADMIN) {
            throw new IllegalArgumentException("ADMIN không đăng ký được");
        }
        return create(username, passwordHash, fullName, role,
                role == Role.TEACHER ? AccountStatus.PENDING : AccountStatus.ACTIVE, now);
    }

    /** Admin đầu tiên, tạo lúc khởi động từ biến môi trường (ADR-0030). */
    static UserAccount createAdmin(String username, String passwordHash, String fullName, Instant now) {
        return create(username, passwordHash, fullName, Role.ADMIN, AccountStatus.ACTIVE, now);
    }

    private static UserAccount create(String username, String passwordHash, String fullName, Role role,
                                      AccountStatus status, Instant now) {
        return new UserAccount(
                normalizeUsername(username),
                requireText(passwordHash, "passwordHash"),
                requireText(fullName, "fullName").trim(),
                Objects.requireNonNull(role, "role"),
                status,
                Objects.requireNonNull(now, "now"));
    }

    /** Duyệt giáo viên đang chờ. */
    void approve() {
        requireStatus(AccountStatus.PENDING);
        status = AccountStatus.ACTIVE;
    }

    /** Từ chối giáo viên đang chờ: tài khoản bị khóa, username vẫn giữ. */
    void reject() {
        requireStatus(AccountStatus.PENDING);
        status = AccountStatus.LOCKED;
    }

    /** Khóa tài khoản đang dùng. Tài khoản đang chờ duyệt thì dùng {@link #reject}. */
    void lock() {
        requireStatus(AccountStatus.ACTIVE);
        status = AccountStatus.LOCKED;
    }

    /** Mở khóa; tài khoản bị từ chối khi duyệt mở khóa cũng thành {@code ACTIVE}. */
    void unlock() {
        requireStatus(AccountStatus.LOCKED);
        status = AccountStatus.ACTIVE;
    }

    /** @param newPasswordHash mật khẩu mới <b>đã băm</b> */
    void changePassword(String newPasswordHash) {
        passwordHash = requireText(newPasswordHash, "passwordHash");
    }

    /** Đổi họ tên hiển thị. */
    void updateFullName(String newFullName) {
        String trimmed = requireText(newFullName, "fullName").trim();
        if (trimmed.length() > FULL_NAME_MAX_LENGTH) {
            throw new IllegalArgumentException("fullName must be at most " + FULL_NAME_MAX_LENGTH + " characters");
        }
        fullName = trimmed;
    }

    /** Gắn hoặc đổi email đã xác thực cho tài khoản. */
    void linkEmail(String newEmail) {
        email = normalizeEmail(newEmail);
    }

    boolean isActive() {
        return status == AccountStatus.ACTIVE;
    }

    private void requireStatus(AccountStatus expected) {
        if (status != expected) {
            throw new BusinessException(IdentityErrorCode.INVALID_ACCOUNT_STATE);
        }
    }

    /** Dùng chung cho đăng ký và đăng nhập, để hai nơi chuẩn hóa giống nhau. */
    static String normalizeUsername(String username) {
        return requireText(username, "username").trim().toLowerCase(Locale.ROOT);
    }

    /** Chuẩn hóa email (bỏ khoảng trắng hai đầu, chữ thường) dùng chung khi lưu và tra cứu. */
    static String normalizeEmail(String email) {
        String normalized = requireText(email, "email").trim().toLowerCase(Locale.ROOT);
        if (normalized.length() > EMAIL_MAX_LENGTH) {
            throw new IllegalArgumentException("email must be at most " + EMAIL_MAX_LENGTH + " characters");
        }
        return normalized;
    }

    private static String requireText(String value, String name) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(name + " must not be blank");
        }
        return value;
    }

    Long getId() {
        return id;
    }

    String getUsername() {
        return username;
    }

    String getPasswordHash() {
        return passwordHash;
    }

    String getFullName() {
        return fullName;
    }

    String getEmail() {
        return email;
    }

    Role getRole() {
        return role;
    }

    AccountStatus getStatus() {
        return status;
    }

    Instant getCreatedAt() {
        return createdAt;
    }
}
