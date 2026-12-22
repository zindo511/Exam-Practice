package vn.exampractice.notification.internal;

import java.time.Instant;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.web.PageResponse;

/** Hòm thông báo của một người (ADR-0038). Mọi hàm nhận {@code userId} của người gọi (ADR-0015). */
@Service
class NotificationService {

    private final NotificationRepository repository;

    NotificationService(NotificationRepository repository) {
        this.repository = repository;
    }

    /** Mới nhất trước; {@code Sort} trong {@code pageable} bị bỏ qua. */
    @Transactional(readOnly = true)
    PageResponse<NotificationResponse> list(Long userId, Pageable pageable) {
        return PageResponse.from(repository.findByRecipientIdOrderByCreatedAtDescIdDesc(userId,
                PageRequest.of(pageable.getPageNumber(), pageable.getPageSize())).map(NotificationResponse::from));
    }

    @Transactional(readOnly = true)
    UnreadCountResponse unreadCount(Long userId) {
        return new UnreadCountResponse(repository.countByRecipientIdAndReadAtIsNull(userId));
    }

    @Transactional
    void markRead(Long userId, Long notificationId) {
        repository.findByIdAndRecipientId(notificationId, userId)
                .orElseThrow(() -> new BusinessException(NotificationErrorCode.NOTIFICATION_NOT_FOUND))
                .markRead(Instant.now());
    }

    @Transactional
    void markAllRead(Long userId) {
        repository.markAllRead(userId, Instant.now());
    }
}
