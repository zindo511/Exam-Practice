package vn.exampractice.examination.internal;

import java.io.IOException;
import java.util.stream.Collectors;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter.SseEventBuilder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.atLeast;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockingDetails;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

/** Unit test cho {@link WaitingRoomEvents}: gửi đúng phòng chờ, chỉ sau commit, rồi đóng stream. */
class WaitingRoomEventsTest {

    private static final long SESSION = 7L;
    private static final long OTHER_SESSION = 8L;

    private final WaitingRoomEvents events = new WaitingRoomEvents();

    @AfterEach
    void clearTransaction() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void publish_sends_event_to_everyone_waiting_for_that_session_then_completes() throws IOException {
        SseEmitter alice = mock(SseEmitter.class);
        SseEmitter bob = mock(SseEmitter.class);
        SseEmitter otherRoom = mock(SseEmitter.class);
        events.register(SESSION, alice);
        events.register(SESSION, bob);
        events.register(OTHER_SESSION, otherRoom);

        events.publish(SESSION, WaitingRoomEvents.Event.EXAM_OPENED);

        assertThat(sent(alice)).contains("event:exam_opened");
        verify(alice).complete();
        assertThat(sent(bob)).contains("event:exam_opened");
        verify(bob).complete();
        verify(otherRoom, never()).send(any(SseEventBuilder.class));
        verify(otherRoom, never()).complete();
        assertThat(events.waitingCount(SESSION)).isZero();
        assertThat(events.waitingCount(OTHER_SESSION)).isEqualTo(1);
    }

    @Test
    void publish_after_commit_waits_for_commit() throws IOException {
        SseEmitter alice = mock(SseEmitter.class);
        events.register(SESSION, alice);
        TransactionSynchronizationManager.initSynchronization();

        events.publishAfterCommit(SESSION, WaitingRoomEvents.Event.EXAM_OPENED);
        verify(alice, never()).send(any(SseEventBuilder.class));

        TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);
        assertThat(sent(alice)).contains("event:exam_opened");
    }

    @Test
    void publish_after_commit_sends_nothing_on_rollback() throws IOException {
        SseEmitter alice = mock(SseEmitter.class);
        events.register(SESSION, alice);
        TransactionSynchronizationManager.initSynchronization();

        events.publishAfterCommit(SESSION, WaitingRoomEvents.Event.EXAM_CANCELLED);
        TransactionSynchronizationManager.getSynchronizations()
                .forEach(sync -> sync.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK));

        verify(alice, never()).send(any(SseEventBuilder.class));
        assertThat(events.waitingCount(SESSION)).isEqualTo(1);
    }

    @Test
    void publish_without_transaction_sends_immediately() throws IOException {
        SseEmitter alice = mock(SseEmitter.class);
        events.register(SESSION, alice);

        events.publishAfterCommit(SESSION, WaitingRoomEvents.Event.EXAM_CANCELLED);

        assertThat(sent(alice)).contains("event:exam_cancelled");
    }

    @Test
    void heartbeat_sends_comment_and_keeps_connection_open() throws IOException {
        SseEmitter alice = mock(SseEmitter.class);
        events.register(SESSION, alice);

        events.heartbeat();

        assertThat(sent(alice)).contains(":ping");
        verify(alice, never()).complete();
    }

    @Test
    void broken_connection_does_not_stop_others_from_getting_the_event() throws IOException {
        SseEmitter broken = mock(SseEmitter.class);
        doThrow(new IOException("Trình duyệt đã đóng kết nối")).when(broken).send(any(SseEventBuilder.class));
        SseEmitter alice = mock(SseEmitter.class);
        events.register(SESSION, broken);
        events.register(SESSION, alice);

        events.publish(SESSION, WaitingRoomEvents.Event.EXAM_OPENED);

        verify(broken).completeWithError(any());
        assertThat(sent(alice)).contains("event:exam_opened");
    }

    @Test
    void event_follows_session_status() {
        assertThat(WaitingRoomEvents.Event.of(SessionStatus.SCHEDULED)).isNull();
        assertThat(WaitingRoomEvents.Event.of(SessionStatus.OPEN)).isEqualTo(WaitingRoomEvents.Event.EXAM_OPENED);
        assertThat(WaitingRoomEvents.Event.of(SessionStatus.CANCELLED)).isEqualTo(WaitingRoomEvents.Event.EXAM_CANCELLED);
        assertThat(WaitingRoomEvents.Event.of(SessionStatus.CLOSED)).isEqualTo(WaitingRoomEvents.Event.EXAM_CLOSED);
    }

    /** Nội dung các sự kiện đã gửi tới kết nối, dạng văn bản SSE, bỏ khoảng trắng để dễ so. */
    private static String sent(SseEmitter emitter) throws IOException {
        if (mockingDetails(emitter).getInvocations().isEmpty()) {
            return "";
        }
        ArgumentCaptor<SseEventBuilder> captor = ArgumentCaptor.forClass(SseEventBuilder.class);
        verify(emitter, atLeast(0)).send(captor.capture());
        return captor.getAllValues().stream()
                .flatMap(builder -> builder.build().stream())
                .map(part -> String.valueOf(part.getData()))
                .collect(Collectors.joining())
                .replace(" ", "");
    }
}
