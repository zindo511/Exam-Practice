package vn.exampractice.notification.internal;

import java.time.Instant;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/**
 * Chạy {@link NotificationEmailJob} mỗi 30 giây, tính từ khi lượt trước xong. Tắt cùng thông báo bằng
 * {@code app.notification.enabled=false}. Chạy trên thread riêng ({@link NotificationThreadConfig}).
 */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
@ConditionalOnProperty(name = "app.notification.enabled", havingValue = "true", matchIfMissing = true)
class NotificationEmailScheduler {

    private final NotificationEmailJob job;

    NotificationEmailScheduler(NotificationEmailJob job) {
        this.job = job;
    }

    @Scheduled(fixedDelay = 30_000, initialDelay = 30_000, scheduler = NotificationThreadConfig.EMAIL)
    void run() {
        job.runOnce(Instant.now());
    }
}
