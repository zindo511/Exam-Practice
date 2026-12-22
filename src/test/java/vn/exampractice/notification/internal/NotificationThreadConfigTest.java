package vn.exampractice.notification.internal;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.autoconfigure.task.TaskExecutionAutoConfiguration;
import org.springframework.boot.autoconfigure.task.TaskSchedulingAutoConfiguration;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

import static org.assertj.core.api.Assertions.assertThat;

class NotificationThreadConfigTest {

    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withConfiguration(AutoConfigurations.of(TaskExecutionAutoConfiguration.class,
                    TaskSchedulingAutoConfiguration.class))
            .withUserConfiguration(NotificationThreadConfig.class, Tasks.class);

    @Test
    void inAppAndEmailRunOnTheirOwnThreadsAndTheRestStaysOnTheDefaultPools() {
        runner.run(context -> {
            Tasks tasks = context.getBean(Tasks.class);
            tasks.inApp();
            tasks.otherAsync();
            assertThat(threadOf(Tasks.inApp)).startsWith("notify-in-app-");
            assertThat(threadOf(Tasks.email)).startsWith("notify-email-");
            assertThat(threadOf(Tasks.otherAsync)).startsWith("task-");
            assertThat(threadOf(Tasks.otherJob)).startsWith("scheduling-");
        });
    }

    @Test
    void listenerAndEmailJobNameTheirPool() throws NoSuchMethodException {
        assertThat(NotificationListener.class.getAnnotation(Async.class).value())
                .isEqualTo(NotificationThreadConfig.IN_APP);
        assertThat(NotificationEmailScheduler.class.getDeclaredMethod("run").getAnnotation(Scheduled.class).scheduler())
                .isEqualTo(NotificationThreadConfig.EMAIL);
    }

    private static String threadOf(CompletableFuture<String> future) throws Exception {
        return future.get(5, TimeUnit.SECONDS);
    }

    @Configuration
    @EnableAsync
    @EnableScheduling
    static class Tasks {

        // static: @Async bọc bean này bằng proxy, và field của proxy luôn null.
        static final CompletableFuture<String> inApp = new CompletableFuture<>();
        static final CompletableFuture<String> email = new CompletableFuture<>();
        static final CompletableFuture<String> otherAsync = new CompletableFuture<>();
        static final CompletableFuture<String> otherJob = new CompletableFuture<>();

        @Async(NotificationThreadConfig.IN_APP)
        void inApp() {
            inApp.complete(Thread.currentThread().getName());
        }

        @Async
        void otherAsync() {
            otherAsync.complete(Thread.currentThread().getName());
        }

        @Scheduled(fixedDelay = 60_000, scheduler = NotificationThreadConfig.EMAIL)
        void email() {
            email.complete(Thread.currentThread().getName());
        }

        @Scheduled(fixedDelay = 60_000)
        void otherJob() {
            otherJob.complete(Thread.currentThread().getName());
        }
    }
}
