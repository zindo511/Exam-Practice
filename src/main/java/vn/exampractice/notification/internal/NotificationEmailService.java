package vn.exampractice.notification.internal;

import java.time.Instant;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.identity.IdentityApi;
import vn.exampractice.identity.dto.EmailContact;
import vn.exampractice.shared.mail.EmailMessage;

/**
 * Phần đọc và ghi database khi gửi một email. Mỗi hàm một transaction ngắn, để {@link NotificationEmailJob} gọi SMTP ở
 * giữa mà không giữ kết nối database.
 */
@Service
class NotificationEmailService {

    private final NotificationEmailRepository emailRepository;
    private final NotificationRepository notificationRepository;
    private final NotificationPreferenceService preferenceService;
    private final IdentityApi identityApi;

    NotificationEmailService(NotificationEmailRepository emailRepository, NotificationRepository notificationRepository,
                             NotificationPreferenceService preferenceService, IdentityApi identityApi) {
        this.emailRepository = emailRepository;
        this.notificationRepository = notificationRepository;
        this.preferenceService = preferenceService;
        this.identityApi = identityApi;
    }

    /** Email quá hạn thì không gửi nữa. */
    @Transactional
    int skipExpired(Instant now) {
        return emailRepository.skipExpired(now);
    }

    /**
     * Nội dung và địa chỉ để gửi; rỗng khi không cần gửi. Người nhận đã tắt nhận email hoặc chưa liên kết email thì
     * email chuyển {@code SKIPPED}.
     */
    @Transactional
    Optional<EmailMessage> prepare(Long emailId, Instant now) {
        NotificationEmail email = emailRepository.findById(emailId).orElseThrow();
        if (!email.canSend(now)) {
            return Optional.empty();
        }
        Notification notification = notificationRepository.findById(email.getNotificationId()).orElseThrow();
        Long recipientId = notification.getRecipientId();
        Optional<EmailContact> contact = preferenceService.isEmailEnabled(recipientId)
                ? identityApi.findEmailContact(recipientId) : Optional.empty();
        if (contact.isEmpty()) {
            email.skip();
            return Optional.empty();
        }
        return Optional.of(NotificationEmailTemplate.render(notification, contact.get()));
    }

    @Transactional
    void markSent(Long emailId, Instant now) {
        emailRepository.findById(emailId).orElseThrow().markSent(now);
    }

    @Transactional
    void markAttemptFailed(Long emailId, Instant now) {
        emailRepository.findById(emailId).orElseThrow().markAttemptFailed(now);
    }
}
