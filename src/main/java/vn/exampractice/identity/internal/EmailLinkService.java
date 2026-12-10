package vn.exampractice.identity.internal;

import java.time.Duration;
import java.time.Instant;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.interceptor.TransactionAspectSupport;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.error.CommonErrorCode;
import vn.exampractice.shared.mail.EmailDeliveryException;
import vn.exampractice.shared.mail.EmailMessage;
import vn.exampractice.shared.mail.EmailSender;

/**
 * Liên kết hoặc thay thế email khôi phục cho người đang đăng nhập (mọi vai trò).
 *
 * <p>Luồng 2 bước:
 * <ol>
 *   <li>{@link #requestCode}: kiểm tra mật khẩu hiện tại, kiểm tra email hợp lệ và chưa thuộc tài khoản khác,
 *       cấp mã OTP {@link OtpPurpose#LINK_EMAIL} và gửi qua {@link EmailSender}.</li>
 *   <li>{@link #confirm}: xác thực và tiêu thụ mã OTP, rồi lưu email vào {@link UserAccount}.</li>
 * </ol>
 */
@Service
class EmailLinkService {

    private static final Logger log = LoggerFactory.getLogger(EmailLinkService.class);

    private final UserAccountRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final OtpService otpService;
    private final EmailSender emailSender;

    EmailLinkService(UserAccountRepository userRepository, PasswordEncoder passwordEncoder, OtpService otpService,
                     EmailSender emailSender) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.otpService = otpService;
        this.emailSender = emailSender;
    }

    /**
     * Gửi mã OTP 6 chữ số tới email người dùng muốn liên kết (hoặc đổi sang email mới).
     *
     * <p>Nếu gửi email qua SMTP thất bại, ném {@code EMAIL_SEND_FAILED} để transaction rollback, không làm người
     * dùng bị vướng cooldown do lỗi hạ tầng.
     */
    @Transactional
    void requestCode(Long userId, String email, String currentPassword) {
        UserAccount user = findCurrentUser(userId);
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new BusinessException(IdentityErrorCode.WRONG_PASSWORD);
        }
        String normalizedEmail = UserAccount.normalizeEmail(email);
        checkEmailAvailableFor(user, normalizedEmail);

        String code = otpService.issue(user.getId(), OtpPurpose.LINK_EMAIL, normalizedEmail, Instant.now());
        try {
            emailSender.send(buildLinkEmailMessage(user, normalizedEmail, code, otpService.ttl()));
        } catch (EmailDeliveryException e) {
            log.error("Không gửi được email OTP liên kết email cho tài khoản id={}", user.getId(), e);
            throw new BusinessException(IdentityErrorCode.EMAIL_SEND_FAILED);
        }
    }

    /**
     * Xác nhận mã OTP và gắn (hoặc thay thế) email cho người đang đăng nhập.
     *
     * <p>Không rollback khi ném {@link BusinessException} để số lần nhập sai OTP được lưu lại; riêng xung đột
     * ràng buộc {@code UNIQUE (email)} khi có hai request đồng thời thì chủ động đánh dấu rollback trước khi báo
     * {@code EMAIL_TAKEN}.
     */
    @Transactional(noRollbackFor = BusinessException.class)
    UserResponse confirm(Long userId, String email, String code) {
        UserAccount user = findCurrentUser(userId);
        String normalizedEmail = UserAccount.normalizeEmail(email);
        checkEmailAvailableFor(user, normalizedEmail);

        otpService.verifyAndConsume(user.getId(), OtpPurpose.LINK_EMAIL, normalizedEmail, code, Instant.now());
        user.linkEmail(normalizedEmail);
        try {
            userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            markRollbackOnlyIfActive();
            throw new BusinessException(IdentityErrorCode.EMAIL_TAKEN);
        }
        return UserResponse.from(user);
    }

    private UserAccount findCurrentUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(CommonErrorCode.UNAUTHENTICATED));
    }

    private void checkEmailAvailableFor(UserAccount user, String normalizedEmail) {
        if (normalizedEmail.equals(user.getEmail())) {
            throw new BusinessException(IdentityErrorCode.EMAIL_ALREADY_LINKED);
        }
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new BusinessException(IdentityErrorCode.EMAIL_TAKEN);
        }
    }

    private static void markRollbackOnlyIfActive() {
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
        }
    }

    private static EmailMessage buildLinkEmailMessage(UserAccount user, String targetEmail, String code, Duration ttl) {
        String subject = "[Exam-Practice] Mã xác thực liên kết email";
        String body = """
                Xin chào %s,

                Mã xác thực để liên kết email với tài khoản Exam-Practice (@%s) của bạn là:

                    %s

                Mã có hiệu lực trong %s và chỉ sử dụng được một lần.
                Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này và kiểm tra lại bảo mật tài khoản.
                """.formatted(user.getFullName(), user.getUsername(), code, formatDuration(ttl));
        return new EmailMessage(targetEmail, subject, body);
    }

    static String formatDuration(Duration ttl) {
        long minutes = ttl.toMinutes();
        if (minutes > 0 && ttl.toSecondsPart() == 0) {
            return minutes + " phút";
        }
        return ttl.toSeconds() + " giây";
    }
}
