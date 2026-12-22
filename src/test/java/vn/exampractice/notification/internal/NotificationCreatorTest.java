package vn.exampractice.notification.internal;

import java.time.Instant;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import vn.exampractice.classroom.ClassroomApi;
import vn.exampractice.classroom.dto.ClassroomStudent;
import vn.exampractice.classroom.event.ClassJoinRequestedEvent;
import vn.exampractice.classroom.event.ClassMembersApprovedEvent;
import vn.exampractice.examination.event.AttemptFinishedEvent;
import vn.exampractice.examination.event.ExamSessionAssignedEvent;
import vn.exampractice.examination.event.ExamSessionCancelledEvent;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Ai nhận thông báo gì từ mỗi event (ADR-0038). */
@ExtendWith(MockitoExtension.class)
class NotificationCreatorTest {

    private static final long SESSION = 7L;
    private static final long TEACHER = 9L;
    private static final long CLASSROOM = 12L;
    private static final Instant START = Instant.parse("2026-12-23T01:00:00Z");
    private static final Instant END = Instant.parse("2026-12-23T02:00:00Z");

    @Mock
    private NotificationRepository repository;

    @Mock
    private NotificationEmailRepository emailRepository;

    @Mock
    private ClassroomApi classroomApi;

    @InjectMocks
    private NotificationCreator creator;

    @Captor
    private ArgumentCaptor<List<Notification>> saved;

    @Captor
    private ArgumentCaptor<List<NotificationEmail>> queued;

    @Test
    void student_in_two_assigned_classes_is_told_once() {
        when(classroomApi.findStudents(List.of(1L, 2L))).thenReturn(List.of(
                new ClassroomStudent(1L, 5L), new ClassroomStudent(2L, 5L), new ClassroomStudent(2L, 6L)));

        creator.examAssigned(new ExamSessionAssignedEvent(SESSION, "Kiểm tra", List.of(1L, 2L), START, END));

        assertThat(savedRows()).extracting(Notification::getRecipientId).containsExactly(5L, 6L);
        assertThat(saved.getValue()).allSatisfy(n -> {
            assertThat(n.getType()).isEqualTo(NotificationType.EXAM_ASSIGNED);
            assertThat(n.getSessionId()).isEqualTo(SESSION);
            assertThat(n.getStartAt()).isEqualTo(START);
            assertThat(n.isRead()).isFalse();
        });
    }

    @Test
    void student_already_told_is_skipped_when_another_class_is_added() {
        when(classroomApi.findStudents(List.of(2L))).thenReturn(List.of(
                new ClassroomStudent(2L, 5L), new ClassroomStudent(2L, 6L)));
        when(repository.findRecipientsOfAssigned(SESSION)).thenReturn(Set.of(5L));

        creator.examAssigned(new ExamSessionAssignedEvent(SESSION, "Kiểm tra", List.of(2L), START, END));

        assertThat(savedRows()).extracting(Notification::getRecipientId).containsExactly(6L);
    }

    @Test
    void cancelling_tells_class_students_and_participants_once() {
        when(classroomApi.findStudents(List.of(1L))).thenReturn(List.of(new ClassroomStudent(1L, 5L)));

        creator.examCancelled(new ExamSessionCancelledEvent(SESSION, "Kiểm tra", List.of(1L), List.of(5L, 8L),
                START, END));

        assertThat(savedRows()).extracting(Notification::getRecipientId).containsExactly(5L, 8L);
    }

    @Test
    void cancelling_a_code_session_does_not_ask_for_classes() {
        creator.examCancelled(new ExamSessionCancelledEvent(SESSION, "Kiểm tra", List.of(), List.of(8L), START, END));

        assertThat(savedRows()).extracting(Notification::getRecipientId).containsExactly(8L);
        verifyNoInteractions(classroomApi);
    }

    @Test
    void assigned_exam_queues_one_email_per_notification_until_the_exam_closes() {
        when(classroomApi.findStudents(List.of(1L))).thenReturn(List.of(new ClassroomStudent(1L, 5L)));
        Notification stored = mock(Notification.class);
        when(stored.getId()).thenReturn(40L);
        when(repository.saveAll(any())).thenReturn(List.of(stored));

        creator.examAssigned(new ExamSessionAssignedEvent(SESSION, "Kiểm tra", List.of(1L), START, END));

        verify(emailRepository).saveAll(queued.capture());
        assertThat(queued.getValue()).singleElement().satisfies(email -> {
            assertThat(email.getNotificationId()).isEqualTo(40L);
            assertThat(email.getExpiresAt()).isEqualTo(END);
            assertThat(email.getStatus()).isEqualTo(EmailStatus.PENDING);
        });
    }

    @Test
    void cancelling_drops_unsent_assignment_emails() {
        creator.examCancelled(new ExamSessionCancelledEvent(SESSION, "Kiểm tra", List.of(), List.of(8L), START, END));

        verify(emailRepository).skipAssigned(SESSION);
    }

    @Test
    void other_notifications_do_not_queue_email() {
        creator.attemptFinished(new AttemptFinishedEvent(30L, SESSION, "Kiểm tra", TEACHER));
        creator.membersApproved(new ClassMembersApprovedEvent(CLASSROOM, "10A1", List.of(5L)));

        verifyNoInteractions(emailRepository);
    }

    @Test
    void finished_attempts_are_grouped_while_unread() {
        AttemptFinishedEvent event = new AttemptFinishedEvent(30L, SESSION, "Kiểm tra", TEACHER);
        when(repository.existsByRecipientIdAndTypeAndSessionIdAndReadAtIsNull(TEACHER,
                NotificationType.ATTEMPT_FINISHED, SESSION)).thenReturn(false, true);

        assertThat(creator.attemptFinished(event)).containsExactly(TEACHER);
        assertThat(creator.attemptFinished(event)).isEmpty();

        assertThat(savedRows()).extracting(Notification::getRecipientId).containsExactly(TEACHER);
    }

    @Test
    void join_requests_are_grouped_while_unread() {
        when(repository.existsByRecipientIdAndTypeAndClassroomIdAndReadAtIsNull(TEACHER,
                NotificationType.CLASS_JOIN_REQUESTED, CLASSROOM)).thenReturn(true);

        creator.joinRequested(new ClassJoinRequestedEvent(CLASSROOM, "10A1", TEACHER));

        verify(repository, never()).save(any());
    }

    @Test
    void approved_students_are_told_about_the_class() {
        creator.membersApproved(new ClassMembersApprovedEvent(CLASSROOM, "10A1", List.of(5L, 6L)));

        assertThat(savedRows()).hasSize(2).allSatisfy(n -> {
            assertThat(n.getClassroomId()).isEqualTo(CLASSROOM);
            assertThat(n.getSessionId()).isNull();
            assertThat(n.getTitle()).isEqualTo("10A1");
        });
    }

    /** Dòng đã ghi trong đúng một lần gọi {@code saveAll}. */
    private List<Notification> savedRows() {
        verify(repository).saveAll(saved.capture());
        return saved.getValue();
    }
}
