package vn.exampractice.notification.internal;

import java.time.Instant;

/**
 * Một thông báo của người đang đăng nhập.
 *
 * @param sessionId   kỳ thi được nói tới; rỗng nếu thông báo về lớp
 * @param classroomId lớp được nói tới; rỗng nếu thông báo về kỳ thi
 * @param title       tên kỳ thi hoặc tên lớp lúc tạo thông báo
 * @param startAt     giờ mở kỳ thi, chỉ có ở thông báo giao và hủy kỳ thi
 */
record NotificationResponse(Long id, NotificationType type, Long sessionId, Long classroomId, String title,
                            Instant startAt, Instant endAt, Instant createdAt, boolean read) {

    static NotificationResponse from(Notification notification) {
        return new NotificationResponse(notification.getId(), notification.getType(), notification.getSessionId(),
                notification.getClassroomId(), notification.getTitle(), notification.getStartAt(),
                notification.getEndAt(), notification.getCreatedAt(), notification.isRead());
    }
}
