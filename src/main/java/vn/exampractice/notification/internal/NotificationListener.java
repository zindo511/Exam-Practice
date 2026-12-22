package vn.exampractice.notification.internal;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import vn.exampractice.classroom.event.ClassJoinRequestedEvent;
import vn.exampractice.classroom.event.ClassMembersApprovedEvent;
import vn.exampractice.examination.event.AttemptFinishedEvent;
import vn.exampractice.examination.event.ExamResultsPublishedEvent;
import vn.exampractice.examination.event.ExamSessionAssignedEvent;
import vn.exampractice.examination.event.ExamSessionCancelledEvent;

/**
 * Nghe event của classroom và examination (ADR-0038). Chạy sau khi bên phát commit, trên thread khác: lỗi ở đây chỉ
 * được ghi log, không ảnh hưởng nghiệp vụ, và request không phải giữ thêm một kết nối database.
 *
 * <p>Tắt bằng {@code app.notification.enabled=false}; test tắt nó để thread nền không ghi vào dữ liệu của test.
 */
@Component
@EnableAsync
@Async
@ConditionalOnProperty(name = "app.notification.enabled", havingValue = "true", matchIfMissing = true)
class NotificationListener {

    private static final Logger log = LoggerFactory.getLogger(NotificationListener.class);

    private final NotificationCreator creator;

    NotificationListener(NotificationCreator creator) {
        this.creator = creator;
    }

    @TransactionalEventListener
    void on(ExamSessionAssignedEvent event) {
        creator.examAssigned(event);
    }

    @TransactionalEventListener
    void on(ExamSessionCancelledEvent event) {
        creator.examCancelled(event);
    }

    @TransactionalEventListener
    void on(ExamResultsPublishedEvent event) {
        creator.resultsPublished(event);
    }

    @TransactionalEventListener
    void on(ClassMembersApprovedEvent event) {
        creator.membersApproved(event);
    }

    @TransactionalEventListener
    void on(AttemptFinishedEvent event) {
        ignoreDuplicate(() -> creator.attemptFinished(event));
    }

    @TransactionalEventListener
    void on(ClassJoinRequestedEvent event) {
        ignoreDuplicate(() -> creator.joinRequested(event));
    }

    /** Unique index chặn nghĩa là event khác vừa tạo đúng thông báo này, nên coi như xong. */
    private static void ignoreDuplicate(Runnable work) {
        try {
            work.run();
        } catch (DataIntegrityViolationException e) {
            log.debug("Bỏ qua thông báo trùng: {}", e.getMessage());
        }
    }
}
