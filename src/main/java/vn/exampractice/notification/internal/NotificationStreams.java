package vn.exampractice.notification.internal;

import java.io.IOException;
import java.time.Duration;
import java.util.Collection;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArraySet;

import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter.SseEventBuilder;

/**
 * Kết nối SSE của chuông thông báo, theo từng người; mỗi tab đang mở là một kết nối (ADR-0038). Giữ trong bộ nhớ, nên
 * chỉ đúng khi chạy một instance.
 *
 * <p>Stream chỉ báo là có thay đổi, không kèm nội dung: trình duyệt nhận được thì tự tải lại. Lớp này không đọc
 * database, để kết nối mở lâu không giữ kết nối database.
 */
@Component
@EnableScheduling
class NotificationStreams {

    static final String CHANGED = "notification_changed";

    /** Stream sống tối đa chừng này; hết hạn thì trình duyệt tự mở lại. */
    private static final Duration TIMEOUT = Duration.ofMinutes(30);

    private final Map<Long, Set<SseEmitter>> emitters = new ConcurrentHashMap<>();

    /** Mở một kết nối và báo ngay một lần, để thông báo tạo trong lúc chưa kết nối không bị sót. */
    SseEmitter open(Long userId) {
        SseEmitter emitter = new SseEmitter(TIMEOUT.toMillis());
        register(userId, emitter);
        send(emitter, changed());
        return emitter;
    }

    /** Thêm một kết nối; tự gỡ khi kết nối kết thúc, hết hạn hay lỗi. */
    void register(Long userId, SseEmitter emitter) {
        emitters.compute(userId, (id, current) -> {
            Set<SseEmitter> set = current == null ? new CopyOnWriteArraySet<>() : current;
            set.add(emitter);
            return set;
        });
        Runnable remove = () -> remove(userId, emitter);
        emitter.onCompletion(remove);
        emitter.onTimeout(remove);
        emitter.onError(error -> remove.run());
    }

    /** Báo cho mọi tab đang mở của những người này. Chỉ gọi khi thông báo đã commit. */
    void notifyChanged(Collection<Long> userIds) {
        userIds.forEach(userId -> emitters.getOrDefault(userId, Set.of())
                .forEach(emitter -> send(emitter, changed())));
    }

    /** Giữ kết nối qua proxy và phát hiện kết nối đã chết, như phòng chờ (ADR-0024). */
    @Scheduled(fixedRate = 25_000, initialDelay = 25_000)
    void heartbeat() {
        emitters.values().forEach(set -> set.forEach(emitter -> send(emitter, SseEmitter.event().comment("ping"))));
    }

    /** Đóng mọi stream khi tắt ứng dụng; nếu không, server chờ chúng như request đang dở và tắt chậm. */
    @EventListener(ContextClosedEvent.class)
    void closeAll() {
        emitters.values().forEach(set -> set.forEach(SseEmitter::complete));
    }

    /** Số tab đang mở của một người; dùng cho test. */
    int openCount(Long userId) {
        return emitters.getOrDefault(userId, Set.of()).size();
    }

    private static SseEventBuilder changed() {
        return SseEmitter.event().name(CHANGED).data("");
    }

    private static void send(SseEmitter emitter, SseEventBuilder event) {
        try {
            emitter.send(event);
        } catch (IOException | IllegalStateException e) {
            // Trình duyệt đã đóng kết nối; một kết nối hỏng không được cản các kết nối khác.
            emitter.completeWithError(e);
        }
    }

    private void remove(Long userId, SseEmitter emitter) {
        emitters.computeIfPresent(userId, (id, set) -> {
            set.remove(emitter);
            return set.isEmpty() ? null : set;
        });
    }
}
