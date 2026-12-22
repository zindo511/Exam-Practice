package vn.exampractice.notification.internal;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;

/**
 * Thread riêng cho thông báo trong ứng dụng và cho email (ADR-0038): SMTP chậm chỉ làm chậm email, không làm trễ chuông
 * thông báo hay job mở, đóng kỳ thi.
 *
 * <p>{@code defaultCandidate = false}: chỉ nơi ghi rõ tên mới dùng hai pool này, và Spring Boot vẫn tạo pool mặc định
 * cho {@code @Async} và {@code @Scheduled} còn lại.
 */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "app.notification.enabled", havingValue = "true", matchIfMissing = true)
class NotificationThreadConfig {

    static final String IN_APP = "notificationInAppExecutor";
    static final String EMAIL = "notificationEmailTaskScheduler";

    /** Mỗi thread dùng một kết nối database, nên để ít cho pool kết nối còn chỗ phục vụ request. */
    @Bean(name = IN_APP, defaultCandidate = false)
    ThreadPoolTaskExecutor inAppExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setThreadNamePrefix("notify-in-app-");
        executor.setCorePoolSize(2);
        // Tắt ứng dụng thì chờ xử lý nốt event đang xếp hàng.
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(20);
        return executor;
    }

    /** Một thread là đủ: job gửi lần lượt từng email, và chạy song song sẽ gửi trùng. */
    @Bean(name = EMAIL, defaultCandidate = false)
    ThreadPoolTaskScheduler emailTaskScheduler() {
        ThreadPoolTaskScheduler scheduler = new ThreadPoolTaskScheduler();
        scheduler.setThreadNamePrefix("notify-email-");
        scheduler.setPoolSize(1);
        return scheduler;
    }
}
