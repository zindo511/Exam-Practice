package vn.exampractice.identity.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.mail.EmailDeliveryException;
import vn.exampractice.shared.mail.EmailMessage;
import vn.exampractice.shared.mail.EmailSender;

/**
 * Luồng quên mật khẩu 3 bước không cần đăng nhập:
 * <ol>
 *   <li>{@link #requestOtp}: nhận email → nếu thuộc tài khoản không bị khóa thì cấp OTP {@link OtpPurpose#RESET_PASSWORD}
 *       và gửi qua {@link EmailSender}. Email không tồn tại hoặc tài khoản bị khóa thì âm thầm kết thúc (chống dò email).</li>
 *   <li>{@link #verifyOtp}: xác thực và tiêu thụ OTP ngay → cấp {@code resetToken} JWT ngắn hạn (mặc định 5 phút)
 *       mang dấu vân tay mật khẩu hiện tại.</li>
 *   <li>{@link #resetPassword}: kiểm tra {@code resetToken} và dấu vân tay mật khẩu → đổi mật khẩu và thu hồi mọi
 *       refresh token của người dùng; dấu vân tay đổi nên {@code resetToken} tự vô hiệu ngay (dùng đúng một lần).</li>
 * </ol>
 */
@Service
class PasswordResetService {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetService.class);

    private final UserAccountRepository userRepository;
    private final OtpService otpService;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;
    private final RefreshTokenService refreshTokenService;
    private final EmailSender emailSender;

    PasswordResetService(UserAccountRepository userRepository, OtpService otpService, JwtService jwtService,
                         PasswordEncoder passwordEncoder, RefreshTokenService refreshTokenService,
                         EmailSender emailSender) {
        this.userRepository = userRepository;
        this.otpService = otpService;
        this.jwtService = jwtService;
        this.passwordEncoder = passwordEncoder;
        this.refreshTokenService = refreshTokenService;
        this.emailSender = emailSender;
    }

    /**
     * Bước 1: gửi OTP đặt lại mật khẩu tới email đã liên kết.
     *
     * <p>Không báo lỗi nếu email không tồn tại hay tài khoản đang bị khóa, để tránh lộ danh sách email trong hệ thống.
     * Nếu gửi SMTP thất bại thì ném {@code EMAIL_SEND_FAILED} để transaction rollback OTP vừa tạo.
     */
    @Transactional
    void requestOtp(String email) {
        String normalizedEmail = UserAccount.normalizeEmail(email);
        Optional<UserAccount> found = userRepository.findByEmail(normalizedEmail);
        if (found.isEmpty() || found.get().getStatus() == AccountStatus.LOCKED) {
            return;
        }

        UserAccount user = found.get();
        String code = otpService.issue(user.getId(), OtpPurpose.RESET_PASSWORD, normalizedEmail, Instant.now());
        try {
            emailSender.send(buildResetEmailMessage(user, normalizedEmail, code, otpService.ttl()));
        } catch (EmailDeliveryException e) {
            log.error("Không gửi được email OTP đặt lại mật khẩu cho tài khoản id={}", user.getId(), e);
            throw new BusinessException(IdentityErrorCode.EMAIL_SEND_FAILED);
        }
    }

    /**
     * Bước 2: xác thực và tiêu thụ mã OTP ngay, sau đó phát {@code resetToken} JWT ngắn hạn để bước 3 đổi mật khẩu.
     *
     * <p>Không rollback khi ném {@link BusinessException} để số lần nhập sai OTP được lưu lại.
     */
    @Transactional(noRollbackFor = BusinessException.class)
    ResetTokenResponse verifyOtp(String email, String code) {
        String normalizedEmail = UserAccount.normalizeEmail(email);
        UserAccount user = userRepository.findByEmail(normalizedEmail)
                .filter(found -> found.getStatus() != AccountStatus.LOCKED)
                .orElseThrow(() -> new BusinessException(IdentityErrorCode.OTP_INVALID));

        otpService.verifyAndConsume(user.getId(), OtpPurpose.RESET_PASSWORD, normalizedEmail, code, Instant.now());

        String resetToken = jwtService.issuePasswordResetToken(user.getId(), user.getPasswordHash());
        return new ResetTokenResponse(resetToken, jwtService.resetTokenExpirationSeconds());
    }

    /**
     * Bước 3: đổi mật khẩu bằng {@code resetToken} và đăng xuất mọi thiết bị đang đăng nhập.
     */
    @Transactional
    void resetPassword(String resetToken, String newPassword) {
        JwtService.PasswordResetClaims claims = jwtService.parsePasswordResetToken(resetToken)
                .orElseThrow(() -> new BusinessException(IdentityErrorCode.RESET_TOKEN_INVALID));
        UserAccount user = userRepository.findById(claims.userId())
                .filter(found -> found.getStatus() != AccountStatus.LOCKED)
                .orElseThrow(() -> new BusinessException(IdentityErrorCode.RESET_TOKEN_INVALID));
        if (!JwtService.matchesPasswordFingerprint(claims.passwordFingerprint(), user.getPasswordHash())) {
            throw new BusinessException(IdentityErrorCode.RESET_TOKEN_INVALID);
        }

        user.changePassword(passwordEncoder.encode(newPassword));
        Instant now = Instant.now();
        // Đổi entity trước rồi mới thu hồi: câu UPDATE thu hồi ghi thay đổi mật khẩu trước khi xóa persistence context.
        refreshTokenService.revokeAll(user.getId(), now);
        otpService.invalidateActive(user.getId(), OtpPurpose.RESET_PASSWORD, now);
    }

    private static EmailMessage buildResetEmailMessage(UserAccount user, String targetEmail, String code, Duration ttl) {
        String subject = "[Exam-Practice] Mã xác thực đặt lại mật khẩu";
        String body = """
                Xin chào %s,

                Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản Exam-Practice (@%s).
                Mã xác thực của bạn là:

                    %s

                Mã có hiệu lực trong %s và chỉ sử dụng được một lần.
                Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này — mật khẩu của bạn vẫn không thay đổi.
                """.formatted(user.getFullName(), user.getUsername(), code, EmailLinkService.formatDuration(ttl));
        return new EmailMessage(targetEmail, subject, body);
    }
}
