package vn.exampractice.notification.internal;

import java.time.Instant;
import java.util.Optional;
import java.util.Set;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Truy vấn và lưu {@link Notification}. Truy vấn cho người dùng luôn lọc theo {@code recipientId}. */
interface NotificationRepository extends JpaRepository<Notification, Long> {

    Page<Notification> findByRecipientIdOrderByCreatedAtDescIdDesc(Long recipientId, Pageable pageable);

    long countByRecipientIdAndReadAtIsNull(Long recipientId);

    Optional<Notification> findByIdAndRecipientId(Long id, Long recipientId);

    boolean existsByRecipientIdAndTypeAndSessionIdAndReadAtIsNull(Long recipientId, NotificationType type,
                                                                  Long sessionId);

    boolean existsByRecipientIdAndTypeAndClassroomIdAndReadAtIsNull(Long recipientId, NotificationType type,
                                                                    Long classroomId);

    /** Những người đã được báo giao kỳ thi này, dù đã đọc hay chưa. */
    @Query("""
            select n.recipientId from Notification n
            where n.sessionId = :sessionId
              and n.type = vn.exampractice.notification.internal.NotificationType.EXAM_ASSIGNED""")
    Set<Long> findRecipientsOfAssigned(@Param("sessionId") Long sessionId);

    @Modifying
    @Query("update Notification n set n.readAt = :now where n.recipientId = :recipientId and n.readAt is null")
    void markAllRead(@Param("recipientId") Long recipientId, @Param("now") Instant now);
}
