package vn.exampractice.notification.internal;

import java.time.Instant;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import vn.exampractice.examination.event.AttemptFinishedEvent;
import vn.exampractice.examination.event.ExamSessionAssignedEvent;

import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Ghi thông báo xong mới báo qua SSE; thông báo trùng thì thôi (ADR-0038). */
@ExtendWith(MockitoExtension.class)
class NotificationListenerTest {

    @Mock
    private NotificationCreator creator;

    @Mock
    private NotificationStreams streams;

    @InjectMocks
    private NotificationListener listener;

    @Test
    void recipients_are_told_after_the_notifications_are_saved() {
        Instant start = Instant.parse("2026-12-23T01:00:00Z");
        ExamSessionAssignedEvent event = new ExamSessionAssignedEvent(7L, "Kiểm tra", List.of(1L), start,
                start.plusSeconds(3600));
        when(creator.examAssigned(event)).thenReturn(Set.of(5L, 6L));

        listener.on(event);

        InOrder order = inOrder(creator, streams);
        order.verify(creator).examAssigned(event);
        order.verify(streams).notifyChanged(Set.of(5L, 6L));
    }

    @Test
    void duplicate_notification_is_ignored_and_nobody_is_told() {
        AttemptFinishedEvent event = new AttemptFinishedEvent(30L, 7L, "Kiểm tra", 9L);
        when(creator.attemptFinished(event)).thenThrow(new DataIntegrityViolationException("trùng"));

        listener.on(event);

        verifyNoInteractions(streams);
    }
}
