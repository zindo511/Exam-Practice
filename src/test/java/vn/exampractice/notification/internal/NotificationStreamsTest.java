package vn.exampractice.notification.internal;

import java.io.IOException;
import java.util.List;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter.SseEventBuilder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

/** Báo đúng người, đủ mọi tab, và gỡ kết nối đã kết thúc (ADR-0038). */
class NotificationStreamsTest {

    private static final long USER = 5L;
    private static final long OTHER = 6L;

    private final NotificationStreams streams = new NotificationStreams();

    @Test
    void every_tab_of_the_recipient_is_told_and_nobody_else() throws IOException {
        SseEmitter firstTab = connected(USER);
        SseEmitter secondTab = connected(USER);
        SseEmitter other = connected(OTHER);

        streams.notifyChanged(List.of(USER));

        assertThat(sent(firstTab)).contains("event:" + NotificationStreams.CHANGED);
        assertThat(sent(secondTab)).contains("event:" + NotificationStreams.CHANGED);
        verify(other, never()).send(any(SseEventBuilder.class));
        verify(firstTab, never()).complete();
    }

    @Test
    void person_without_open_tab_is_ignored() {
        streams.notifyChanged(List.of(USER));

        assertThat(streams.openCount(USER)).isZero();
    }

    @Test
    void broken_connection_does_not_stop_the_others() throws IOException {
        SseEmitter broken = connected(USER);
        SseEmitter healthy = connected(OTHER);
        doThrow(new IOException("đã đóng")).when(broken).send(any(SseEventBuilder.class));

        streams.notifyChanged(List.of(USER, OTHER));

        verify(broken).completeWithError(any(IOException.class));
        assertThat(sent(healthy)).contains(NotificationStreams.CHANGED);
    }

    @Test
    void finished_connection_is_removed() {
        SseEmitter emitter = connected(USER);
        connected(USER);
        ArgumentCaptor<Runnable> onCompletion = ArgumentCaptor.forClass(Runnable.class);
        verify(emitter).onCompletion(onCompletion.capture());

        onCompletion.getValue().run();

        assertThat(streams.openCount(USER)).isEqualTo(1);
    }

    @Test
    void shutting_down_closes_every_stream() {
        SseEmitter emitter = connected(USER);
        SseEmitter other = connected(OTHER);

        streams.closeAll();

        verify(emitter).complete();
        verify(other).complete();
    }

    private SseEmitter connected(long userId) {
        SseEmitter emitter = mock(SseEmitter.class);
        streams.register(userId, emitter);
        return emitter;
    }

    /** Nội dung của sự kiện duy nhất đã gửi. */
    private static String sent(SseEmitter emitter) throws IOException {
        ArgumentCaptor<SseEventBuilder> event = ArgumentCaptor.forClass(SseEventBuilder.class);
        verify(emitter).send(event.capture());
        return event.getValue().build().stream().map(part -> String.valueOf(part.getData()))
                .collect(Collectors.joining());
    }
}
