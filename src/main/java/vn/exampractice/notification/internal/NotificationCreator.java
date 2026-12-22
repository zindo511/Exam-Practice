package vn.exampractice.notification.internal;

import java.time.Instant;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.classroom.ClassroomApi;
import vn.exampractice.classroom.dto.ClassroomStudent;
import vn.exampractice.classroom.event.ClassJoinRequestedEvent;
import vn.exampractice.classroom.event.ClassMembersApprovedEvent;
import vn.exampractice.examination.event.AttemptFinishedEvent;
import vn.exampractice.examination.event.ExamResultsPublishedEvent;
import vn.exampractice.examination.event.ExamSessionAssignedEvent;
import vn.exampractice.examination.event.ExamSessionCancelledEvent;

/**
 * Từ event của module khác, chọn người nhận và ghi thông báo (ADR-0038). Mỗi event một transaction;
 * {@link NotificationListener} gọi sau khi transaction của bên phát đã commit. Mỗi hàm trả về ID những người vừa có
 * thông báo mới.
 */
@Service
class NotificationCreator {

    private final NotificationRepository repository;
    private final NotificationEmailRepository emailRepository;
    private final ClassroomApi classroomApi;

    NotificationCreator(NotificationRepository repository, NotificationEmailRepository emailRepository,
                        ClassroomApi classroomApi) {
        this.repository = repository;
        this.emailRepository = emailRepository;
        this.classroomApi = classroomApi;
    }

    /** Báo cho học sinh của các lớp mới được giao, trừ người đã được báo kỳ thi này qua lớp khác. */
    @Transactional
    Collection<Long> examAssigned(ExamSessionAssignedEvent event) {
        Set<Long> recipients = studentsOf(event.classroomIds());
        recipients.removeAll(repository.findRecipientsOfAssigned(event.sessionId()));
        return saveAboutSession(recipients, NotificationType.EXAM_ASSIGNED, event.sessionId(), event.title(),
                event.startAt(), event.endAt());
    }

    /** Báo cho học sinh của các lớp được giao và người đã tham gia, mỗi người một lần. Email giao kỳ thi chưa kịp gửi thì bỏ. */
    @Transactional
    Collection<Long> examCancelled(ExamSessionCancelledEvent event) {
        emailRepository.skipAssigned(event.sessionId());
        Set<Long> recipients = studentsOf(event.classroomIds());
        recipients.addAll(event.participantIds());
        return saveAboutSession(recipients, NotificationType.EXAM_CANCELLED, event.sessionId(), event.title(),
                event.startAt(), event.endAt());
    }

    @Transactional
    Collection<Long> resultsPublished(ExamResultsPublishedEvent event) {
        return saveAboutSession(event.studentIds(), NotificationType.RESULTS_PUBLISHED, event.sessionId(),
                event.title(), null, null);
    }

    @Transactional
    Collection<Long> membersApproved(ClassMembersApprovedEvent event) {
        Instant now = Instant.now();
        repository.saveAll(event.studentIds().stream()
                .map(studentId -> Notification.aboutClassroom(studentId, NotificationType.CLASS_APPROVED,
                        event.classroomId(), event.classroomName(), now))
                .toList());
        return event.studentIds();
    }

    /**
     * Kỳ thi đang có thông báo chưa đọc thì không thêm. Hai bài kết thúc cùng lúc có thể cùng qua được bước kiểm tra;
     * khi đó unique index chặn dòng thứ hai và hàm ném {@code DataIntegrityViolationException}.
     */
    @Transactional
    Collection<Long> attemptFinished(AttemptFinishedEvent event) {
        if (repository.existsByRecipientIdAndTypeAndSessionIdAndReadAtIsNull(event.teacherId(),
                NotificationType.ATTEMPT_FINISHED, event.sessionId())) {
            return List.of();
        }
        return saveAboutSession(List.of(event.teacherId()), NotificationType.ATTEMPT_FINISHED, event.sessionId(),
                event.title(), null, null);
    }

    /** Gộp theo lớp, cùng cách với {@link #attemptFinished}. */
    @Transactional
    Collection<Long> joinRequested(ClassJoinRequestedEvent event) {
        if (repository.existsByRecipientIdAndTypeAndClassroomIdAndReadAtIsNull(event.teacherId(),
                NotificationType.CLASS_JOIN_REQUESTED, event.classroomId())) {
            return List.of();
        }
        repository.save(Notification.aboutClassroom(event.teacherId(), NotificationType.CLASS_JOIN_REQUESTED,
                event.classroomId(), event.classroomName(), Instant.now()));
        return List.of(event.teacherId());
    }

    private Set<Long> studentsOf(Collection<Long> classroomIds) {
        Set<Long> students = new LinkedHashSet<>();
        if (!classroomIds.isEmpty()) {
            classroomApi.findStudents(classroomIds).stream().map(ClassroomStudent::studentId).forEach(students::add);
        }
        return students;
    }

    /** Ghi thông báo, và đưa email vào hàng đợi trong cùng transaction khi loại này có gửi email. */
    private Collection<Long> saveAboutSession(Collection<Long> recipients, NotificationType type, Long sessionId,
                                              String title, Instant startAt, Instant endAt) {
        Instant now = Instant.now();
        List<Notification> saved = repository.saveAll(recipients.stream()
                .map(recipientId -> Notification.aboutSession(recipientId, type, sessionId, title, startAt, endAt, now))
                .toList());
        if (type.sentByEmail()) {
            emailRepository.saveAll(saved.stream()
                    .map(notification -> NotificationEmail.queue(notification.getId(), endAt, now))
                    .toList());
        }
        return recipients;
    }
}
