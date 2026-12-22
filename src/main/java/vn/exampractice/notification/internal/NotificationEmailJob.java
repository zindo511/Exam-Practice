package vn.exampractice.notification.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Component;
import vn.exampractice.shared.mail.EmailMessage;
import vn.exampractice.shared.mail.EmailSender;

/**
 * Gửi email thông báo đang chờ, lần lượt từng email (ADR-0038). Lịch chạy nằm ở {@link NotificationEmailScheduler};
 * test gọi thẳng {@link #runOnce} với giờ tự chọn.
 *
 * <p>Chỉ đúng khi chạy một instance: nhiều instance có thể cùng lấy một email và gửi trùng.
 */
@Component
@EnableConfigurationProperties(NotificationEmailProperties.class)
class NotificationEmailJob {

    /** Số email tối đa mỗi lượt; phần còn lại để lượt sau. */
    static final int BATCH_SIZE = 50;

    private static final Logger log = LoggerFactory.getLogger(NotificationEmailJob.class);

    private final NotificationEmailRepository repository;
    private final NotificationEmailService service;
    private final EmailSender emailSender;
    private final NotificationEmailProperties properties;

    /** Ngày đã ghi log chạm giới hạn, để không ghi lại mỗi lượt. */
    private LocalDate limitLoggedOn;

    NotificationEmailJob(NotificationEmailRepository repository, NotificationEmailService service,
                         EmailSender emailSender, NotificationEmailProperties properties) {
        this.repository = repository;
        this.service = service;
        this.emailSender = emailSender;
        this.properties = properties;
    }

    /** Trả về số email đã gửi trong lượt này. */
    int runOnce(Instant now) {
        service.skipExpired(now);
        List<Long> due = repository.findDueIds(now, Limit.of(BATCH_SIZE));
        if (due.isEmpty()) {
            return 0;
        }
        LocalDate today = LocalDate.ofInstant(now, NotificationEmailTemplate.ZONE);
        Instant startOfDay = today.atStartOfDay(NotificationEmailTemplate.ZONE).toInstant();
        long remaining = properties.dailyLimit()
                - repository.countByStatusAndSentAtGreaterThanEqual(EmailStatus.SENT, startOfDay);
        int sent = 0;
        for (Long id : due) {
            if (sent >= remaining) {
                logLimitReached(today);
                break;
            }
            if (send(id, now)) {
                sent++;
            }
        }
        if (sent > 0) {
            log.info("Đã gửi {} email thông báo", sent);
        }
        return sent;
    }

    /** Một email lỗi không được làm dừng cả lượt. */
    private boolean send(Long id, Instant now) {
        try {
            Optional<EmailMessage> message = service.prepare(id, now);
            if (message.isEmpty()) {
                return false;
            }
            try {
                emailSender.send(message.get());
            } catch (RuntimeException e) {
                log.warn("Không gửi được email thông báo id={}", id, e);
                service.markAttemptFailed(id, now);
                return false;
            }
            service.markSent(id, now);
            return true;
        } catch (RuntimeException e) {
            log.warn("Lỗi khi xử lý email thông báo id={}, để lượt sau", id, e);
            return false;
        }
    }

    private void logLimitReached(LocalDate today) {
        if (!today.equals(limitLoggedOn)) {
            limitLoggedOn = today;
            log.warn("Đã chạm giới hạn {} email thông báo của ngày {}; phần còn lại chờ sang ngày sau",
                    properties.dailyLimit(), today);
        }
    }
}
