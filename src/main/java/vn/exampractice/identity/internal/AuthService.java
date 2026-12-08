package vn.exampractice.identity.internal;

import java.time.Instant;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.error.CommonErrorCode;

/**
 * Đăng ký, đăng nhập, làm mới phiên, đăng xuất và người đang đăng nhập.
 */
@Service
class AuthService {

    private final UserAccountRepository repository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokenService;

    AuthService(UserAccountRepository repository, PasswordEncoder passwordEncoder, JwtService jwtService,
                RefreshTokenService refreshTokenService) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.refreshTokenService = refreshTokenService;
    }

    /**
     * Kết quả đăng nhập hoặc làm mới: access token trả trong body, refresh token đặt vào cookie (ADR-0029).
     */
    record Tokens(TokenResponse accessToken, String refreshToken) {
    }

    /**
     * Tạo tài khoản mới với mật khẩu đã băm.
     *
     * <p>Kiểm tra trùng username hai lớp: {@code existsByUsername} để báo lỗi trong trường hợp
     * thường, và bắt lỗi ràng buộc {@code UNIQUE} của database khi hai người đăng ký cùng một
     * username gần như cùng lúc (cả hai cùng qua bước kiểm tra đầu).
     */
    UserResponse register(RegisterRequest request) {
        String username = UserAccount.normalizeUsername(request.username());
        if (repository.existsByUsername(username)) {
            throw new BusinessException(IdentityErrorCode.USERNAME_TAKEN);
        }
        UserAccount user = UserAccount.register(username, passwordEncoder.encode(request.password()),
                request.fullName(), request.role().toRole(), Instant.now());
        try {
            repository.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            throw new BusinessException(IdentityErrorCode.USERNAME_TAKEN);
        }
        return UserResponse.from(user);
    }

    /**
     * Kiểm tra mật khẩu rồi phát token. Sai username hay sai mật khẩu đều báo cùng một lỗi. Đúng mật khẩu mới báo
     * tài khoản đang chờ duyệt hay bị khóa, để không ai dò được username nào đang chờ duyệt (ADR-0030).
     */
    @Transactional
    Tokens login(LoginRequest request) {
        UserAccount user = repository.findByUsername(UserAccount.normalizeUsername(request.username()))
                .filter(found -> passwordEncoder.matches(request.password(), found.getPasswordHash()))
                .orElseThrow(() -> new BusinessException(IdentityErrorCode.INVALID_CREDENTIALS));
        switch (user.getStatus()) {
            case PENDING -> throw new BusinessException(IdentityErrorCode.ACCOUNT_PENDING);
            case LOCKED -> throw new BusinessException(IdentityErrorCode.ACCOUNT_LOCKED);
            case ACTIVE -> {
            }
        }
        return new Tokens(accessToken(user), refreshTokenService.issue(user.getId(), Instant.now()));
    }

    /**
     * Đổi refresh token lấy access token và refresh token mới. Vai trò lấy lại từ database, nên admin đổi vai trò
     * thì có hiệu lực ở lần làm mới sau. Tài khoản không còn {@code ACTIVE} thì thu hồi mọi refresh token của
     * người đó.
     *
     * <p>Không rollback khi ném lỗi để việc thu hồi vẫn được lưu (xem {@link RefreshTokenService#rotate}).
     */
    @Transactional(noRollbackFor = BusinessException.class)
    Tokens refresh(String refreshToken) {
        Instant now = Instant.now();
        RefreshTokenService.Rotation rotation = refreshTokenService.rotate(refreshToken, now);
        UserAccount user = repository.findById(rotation.userId())
                .orElseThrow(() -> new BusinessException(IdentityErrorCode.REFRESH_TOKEN_INVALID));
        if (!user.isActive()) {
            refreshTokenService.revokeAll(user.getId(), now);
            throw new BusinessException(IdentityErrorCode.REFRESH_TOKEN_INVALID);
        }
        return new Tokens(accessToken(user), rotation.token());
    }

    /** Thu hồi refresh token khi đăng xuất; access token đã cấp vẫn dùng được tới khi hết hạn. */
    void logout(String refreshToken) {
        refreshTokenService.revoke(refreshToken, Instant.now());
    }

    private TokenResponse accessToken(UserAccount user) {
        return TokenResponse.bearer(jwtService.issue(user.getId(), user.getRole()), jwtService.expirationSeconds());
    }

    /** Người đang đăng nhập. Token còn hạn mà tài khoản không còn thì coi như chưa đăng nhập. */
    @Transactional(readOnly = true)
    UserResponse currentUser(Long userId) {
        UserAccount user = repository.findById(userId)
                .orElseThrow(() -> new BusinessException(CommonErrorCode.UNAUTHENTICATED));
        return UserResponse.from(user);
    }
}
