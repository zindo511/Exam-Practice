package vn.exampractice.identity.internal;

import java.time.Instant;
import java.util.Locale;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.web.PageResponse;

/**
 * Admin quản lý tài khoản (ADR-0030): xem, duyệt giáo viên, khóa, đổi vai trò, đặt lại mật khẩu.
 *
 * <p>Khóa, từ chối và đặt lại mật khẩu thu hồi mọi refresh token của người đó; access token đã cấp vẫn dùng được
 * tới khi hết hạn (tối đa 15 phút). Admin không khóa, không từ chối, không đổi vai trò của chính mình.
 */
@Service
class AdminUserService {

    private static final Sort NEWEST_FIRST = Sort.by(Sort.Direction.DESC, "createdAt");

    private final UserAccountRepository repository;
    private final RefreshTokenService refreshTokenService;
    private final PasswordEncoder passwordEncoder;

    AdminUserService(UserAccountRepository repository, RefreshTokenService refreshTokenService,
                     PasswordEncoder passwordEncoder) {
        this.repository = repository;
        this.refreshTokenService = refreshTokenService;
        this.passwordEncoder = passwordEncoder;
    }

    /** Mặc định người mới đăng ký trước; tìm theo username hoặc họ tên, không phân biệt hoa thường. */
    @Transactional(readOnly = true)
    PageResponse<UserResponse> list(Role role, AccountStatus status, String keyword, Pageable pageable) {
        Pageable sorted = pageable.getSort().isSorted()
                ? pageable
                : PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), NEWEST_FIRST);
        String pattern = keyword == null || keyword.isBlank()
                ? "%"
                : "%" + keyword.trim().toLowerCase(Locale.ROOT) + "%";
        Page<UserAccount> page = repository.search(role, status, pattern, sorted);
        return PageResponse.from(page.map(UserResponse::from));
    }

    @Transactional(readOnly = true)
    UserStatsResponse stats() {
        return new UserStatsResponse(
                repository.countByRole(Role.STUDENT),
                repository.countByRole(Role.TEACHER),
                repository.countByRole(Role.ADMIN),
                repository.countByStatus(AccountStatus.PENDING),
                repository.countByStatus(AccountStatus.LOCKED));
    }

    @Transactional
    UserResponse approve(Long userId) {
        UserAccount user = find(userId);
        user.approve();
        return UserResponse.from(user);
    }

    @Transactional
    UserResponse reject(Long adminId, Long userId) {
        UserAccount user = findOther(adminId, userId);
        user.reject();
        return revokeSessions(user);
    }

    @Transactional
    UserResponse lock(Long adminId, Long userId) {
        UserAccount user = findOther(adminId, userId);
        user.lock();
        return revokeSessions(user);
    }

    @Transactional
    UserResponse unlock(Long userId) {
        UserAccount user = find(userId);
        user.unlock();
        return UserResponse.from(user);
    }

    /** Có hiệu lực ở lần làm mới phiên sau, chậm nhất 15 phút; dữ liệu cũ của người đó giữ nguyên. */
    @Transactional
    UserResponse changeRole(Long adminId, Long userId, Role role) {
        UserAccount user = findOther(adminId, userId);
        user.changeRole(role);
        return UserResponse.from(user);
    }

    @Transactional
    void resetPassword(Long userId, String password) {
        UserAccount user = find(userId);
        user.changePassword(passwordEncoder.encode(password));
        revokeSessions(user);
    }

    /**
     * Đổi entity trước rồi mới thu hồi: câu UPDATE thu hồi ghi các thay đổi đang chờ rồi xóa persistence context
     * ({@link RefreshTokenRepository#revokeAllOfUser}).
     */
    private UserResponse revokeSessions(UserAccount user) {
        UserResponse response = UserResponse.from(user);
        refreshTokenService.revokeAll(user.getId(), Instant.now());
        return response;
    }

    private UserAccount findOther(Long adminId, Long userId) {
        if (adminId.equals(userId)) {
            throw new BusinessException(IdentityErrorCode.CANNOT_MODIFY_SELF);
        }
        return find(userId);
    }

    private UserAccount find(Long userId) {
        return repository.findById(userId)
                .orElseThrow(() -> new BusinessException(IdentityErrorCode.USER_NOT_FOUND));
    }
}
