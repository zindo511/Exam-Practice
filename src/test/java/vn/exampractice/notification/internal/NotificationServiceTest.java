package vn.exampractice.notification.internal;

import java.time.Instant;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {

    @Mock
    private NotificationRepository repository;

    @InjectMocks
    private NotificationService service;

    @Test
    void reading_twice_keeps_the_first_time() {
        Notification notification = Notification.aboutClassroom(5L, NotificationType.CLASS_APPROVED, 12L, "10A1",
                Instant.now());
        when(repository.findByIdAndRecipientId(3L, 5L)).thenReturn(Optional.of(notification));

        service.markRead(5L, 3L);
        Instant first = notification.getReadAt();
        service.markRead(5L, 3L);

        assertThat(first).isNotNull();
        assertThat(notification.getReadAt()).isSameAs(first);
    }

    @Test
    void notification_of_someone_else_is_not_found() {
        when(repository.findByIdAndRecipientId(3L, 6L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.markRead(6L, 3L)).isInstanceOfSatisfying(BusinessException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(NotificationErrorCode.NOTIFICATION_NOT_FOUND));
    }
}
