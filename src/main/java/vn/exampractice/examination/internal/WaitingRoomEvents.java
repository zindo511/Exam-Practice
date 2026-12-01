package vn.exampractice.examination.internal;

import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArraySet;

import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Kết nối SSE của các phòng chờ, theo từng kỳ thi (ADR-0024). Giữ trong bộ nhớ, nên chỉ đúng khi chạy một
 * instance.
 *
 * <p>Phòng chờ chỉ cần một tin: gửi xong {@link Event} thì đóng stream của mọi người đang chờ kỳ thi đó.
 */
@Component
@EnableScheduling
class WaitingRoomEvents {

    /** Stream sống tối đa chừng này; hết hạn thì trình duyệt tự mở lại. */
    static final Duration TIMEOUT = Duration.ofMinutes(30);

    /** Sự kiện gửi tới phòng chờ; tên là tên sự kiện SSE. */
    enum Event {
        EXAM_OPENED("exam_opened"),
        EXAM_CANCELLED("exam_cancelled"),
        EXAM_CLOSED("exam_closed");

        private final String sseName;

        Event(String sseName) {
            this.sseName = sseName;
        }

        String sseName() {
            return sseName;
        }

        /** Sự kiện ứng với trạng thái hiện tại của kỳ thi; {@code null} khi kỳ thi còn chờ mở. */
        static Event of(SessionStatus status) {
            return switch (status) {
                case SCHEDULED -> null;
                case OPEN -> EXAM_OPENED;
                case CANCELLED -> EXAM_CANCELLED;
                case CLOSED -> EXAM_CLOSED;
            };
        }
    }

    private final Map<Long, Set<SseEmitter>> emitters = new ConcurrentHashMap<>();

    /** Thêm một kết nối vào phòng chờ của kỳ thi; tự gỡ khi kết nối kết thúc, hết hạn hay lỗi. */
    void register(Long sessionId, SseEmitter emitter) {
        emitters.computeIfAbsent(sessionId, id -> new CopyOnWriteArraySet<>()).add(emitter);
        Runnable remove = () -> remove(sessionId, emitter);
        emitter.onCompletion(remove);
        emitter.onTimeout(remove);
        emitter.onError(error -> remove.run());
    }

    /**
     * Báo cho phòng chờ của kỳ thi sau khi transaction hiện tại commit, để trình duyệt tải lại là thấy trạng
     * thái mới. Không có transaction thì gửi ngay; transaction rollback thì không gửi.
     */
    void publishAfterCommit(Long sessionId, Event event) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            publish(sessionId, event);
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                publish(sessionId, event);
            }
        });
    }

    /** Gửi sự kiện tới mọi kết nối đang chờ kỳ thi rồi đóng chúng. */
    void publish(Long sessionId, Event event) {
        Set<SseEmitter> waiting = emitters.remove(sessionId);
        if (waiting != null) {
            waiting.forEach(emitter -> sendAndComplete(emitter, event));
        }
    }

    /** Gửi một sự kiện tới đúng một kết nối rồi đóng nó, ví dụ khi kỳ thi đã mở trước lúc kết nối. */
    void sendAndComplete(SseEmitter emitter, Event event) {
        try {
            emitter.send(SseEmitter.event().name(event.sseName()).data(""));
            emitter.complete();
        } catch (IOException | IllegalStateException e) {
            // Trình duyệt đã đóng kết nối, hoặc kết nối đã đóng vì sự kiện gửi trước đó.
            emitter.completeWithError(e);
        }
    }

    /**
     * Mỗi 25 giây gửi một dòng chú thích: proxy không cắt kết nối im lặng (nginx mặc định 60 giây), và
     * kết nối đã chết lộ ra khi ghi lỗi.
     */
    @Scheduled(fixedRate = 25_000, initialDelay = 25_000)
    void heartbeat() {
        emitters.values().forEach(set -> set.forEach(emitter -> {
            try {
                emitter.send(SseEmitter.event().comment("ping"));
            } catch (IOException | IllegalStateException e) {
                emitter.completeWithError(e);
            }
        }));
    }

    /** Số kết nối đang chờ kỳ thi; dùng cho test. */
    int waitingCount(Long sessionId) {
        Set<SseEmitter> waiting = emitters.get(sessionId);
        return waiting == null ? 0 : waiting.size();
    }

    private void remove(Long sessionId, SseEmitter emitter) {
        emitters.computeIfPresent(sessionId, (id, set) -> {
            set.remove(emitter);
            return set.isEmpty() ? null : set;
        });
    }
}
