package vn.exampractice.notification.internal;

import java.time.Instant;
import java.util.List;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Truy vấn và lưu {@link NotificationEmail}. */
interface NotificationEmailRepository extends JpaRepository<NotificationEmail, Long> {

    /** Email đến hạn gửi, chờ lâu nhất trước. */
    @Query("""
            select e.id from NotificationEmail e
            where e.status = vn.exampractice.notification.internal.EmailStatus.PENDING and e.nextAttemptAt <= :now
            order by e.nextAttemptAt, e.id""")
    List<Long> findDueIds(@Param("now") Instant now, Limit limit);

    long countByStatusAndSentAtGreaterThanEqual(EmailStatus status, Instant from);

    @Modifying
    @Query("""
            update NotificationEmail e set e.status = vn.exampractice.notification.internal.EmailStatus.SKIPPED
            where e.status = vn.exampractice.notification.internal.EmailStatus.PENDING and e.expiresAt <= :now""")
    int skipExpired(@Param("now") Instant now);

    /** Kỳ thi bị hủy: email báo giao kỳ thi đó mà chưa gửi thì thôi. */
    @Modifying
    @Query("""
            update NotificationEmail e set e.status = vn.exampractice.notification.internal.EmailStatus.SKIPPED
            where e.status = vn.exampractice.notification.internal.EmailStatus.PENDING
              and e.notificationId in (
                select n.id from Notification n
                where n.sessionId = :sessionId
                  and n.type = vn.exampractice.notification.internal.NotificationType.EXAM_ASSIGNED)""")
    int skipAssigned(@Param("sessionId") Long sessionId);
}
