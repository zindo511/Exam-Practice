package vn.exampractice.classroom.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.classroom.event.ClassJoinRequestedEvent;
import vn.exampractice.identity.IdentityApi;
import vn.exampractice.identity.dto.UserSummary;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.security.JoinAttemptLimiter;

/** Phía học sinh của lớp học: vào lớp bằng mã và xem các lớp của mình (ADR-0037). */
@Service
class StudentClassroomService {

    private final ClassroomRepository classroomRepository;
    private final ClassMemberRepository memberRepository;
    private final ClassJoinFailureRepository failureRepository;
    private final ClassJoinFailureRecorder failureRecorder;
    private final IdentityApi identityApi;
    private final ApplicationEventPublisher events;

    StudentClassroomService(ClassroomRepository classroomRepository, ClassMemberRepository memberRepository,
                            ClassJoinFailureRepository failureRepository, ClassJoinFailureRecorder failureRecorder,
                            IdentityApi identityApi, ApplicationEventPublisher events) {
        this.classroomRepository = classroomRepository;
        this.memberRepository = memberRepository;
        this.failureRepository = failureRepository;
        this.failureRecorder = failureRecorder;
        this.identityApi = identityApi;
        this.events = events;
    }

    /**
     * Xin vào lớp bằng mã; giáo viên duyệt rồi mới là thành viên.
     *
     * <ol>
     *   <li>Đang bị tạm chặn vì sai quá nhiều: {@code CLASS_CODE_ATTEMPTS_EXCEEDED}, không kiểm tra mã.</li>
     *   <li>Mã không khớp lớp nào: ghi một lần sai, báo {@code INVALID_CLASS_CODE}.</li>
     *   <li>Lớp đã lưu trữ: {@code INVALID_CLASS_CODE}, không tính là lần sai.</li>
     *   <li>Đang là thành viên hoặc đang chờ duyệt: trả lại lớp, kể cả khi lớp đang khóa nhận thành viên.</li>
     *   <li>Bị từ chối hoặc đã bị xóa khỏi lớp: {@code CLASS_MEMBER_REMOVED}.</li>
     *   <li>Lớp đang khóa nhận thành viên: {@code INVALID_CLASS_CODE}, không tính là lần sai.</li>
     * </ol>
     */
    @Transactional
    MyClassroomResponse join(Long studentId, String rawCode) {
        Instant now = Instant.now();
        requireNotBlocked(studentId, now);

        Optional<Classroom> found = classroomRepository.findByJoinCode(rawCode.trim().toUpperCase(Locale.ROOT));
        if (found.isEmpty()) {
            failureRecorder.record(studentId, now);
            throw new BusinessException(ClassroomErrorCode.INVALID_CLASS_CODE);
        }
        Classroom classroom = found.get();
        if (classroom.isArchived()) {
            throw new BusinessException(ClassroomErrorCode.INVALID_CLASS_CODE);
        }
        Optional<ClassMember> member =
                memberRepository.findByClassroomIdAndStudentId(classroom.getId(), studentId);
        if (member.isPresent()) {
            if (member.get().isRemoved()) {
                throw new BusinessException(ClassroomErrorCode.CLASS_MEMBER_REMOVED);
            }
            return toResponse(classroom, member.get().getStatus());
        }
        if (!classroom.isJoinOpen()) {
            throw new BusinessException(ClassroomErrorCode.INVALID_CLASS_CODE);
        }
        memberRepository.save(ClassMember.request(classroom.getId(), studentId, now));
        events.publishEvent(new ClassJoinRequestedEvent(classroom.getId(), classroom.getName(),
                classroom.getTeacherId()));
        return toResponse(classroom, MemberStatus.PENDING);
    }

    /** Các lớp chưa lưu trữ học sinh đang tham gia hoặc đang chờ duyệt, theo tên. */
    @Transactional(readOnly = true)
    List<MyClassroomResponse> list(Long studentId) {
        Map<Long, MemberStatus> statuses = memberRepository
                .findByStudentIdAndStatusIn(studentId, List.of(MemberStatus.ACTIVE, MemberStatus.PENDING)).stream()
                .collect(Collectors.toMap(ClassMember::getClassroomId, ClassMember::getStatus));
        List<Classroom> classrooms = statuses.isEmpty() ? List.of()
                : classroomRepository.findByIdInAndArchivedAtIsNullOrderByNameAscIdAsc(statuses.keySet());
        if (classrooms.isEmpty()) {
            return List.of();
        }
        Map<Long, UserSummary> teachers =
                identityApi.findUsers(classrooms.stream().map(Classroom::getTeacherId).distinct().toList());
        return classrooms.stream()
                .map(classroom -> MyClassroomResponse.from(classroom, teachers.get(classroom.getTeacherId()),
                        statuses.get(classroom.getId()) == MemberStatus.PENDING))
                .toList();
    }

    /** Lớp học sinh không thuộc về, đang chờ duyệt, hoặc đã lưu trữ, thì coi như không có. */
    @Transactional(readOnly = true)
    MyClassroomResponse get(Long studentId, Long classroomId) {
        if (!memberRepository.existsByClassroomIdAndStudentIdAndStatus(classroomId, studentId, MemberStatus.ACTIVE)) {
            throw new BusinessException(ClassroomErrorCode.CLASSROOM_NOT_FOUND);
        }
        return classroomRepository.findById(classroomId)
                .filter(classroom -> !classroom.isArchived())
                .map(classroom -> toResponse(classroom, MemberStatus.ACTIVE))
                .orElseThrow(() -> new BusinessException(ClassroomErrorCode.CLASSROOM_NOT_FOUND));
    }

    /**
     * Học sinh tự hủy yêu cầu đang chờ: xóa hẳn dòng để sau này xin lại bằng mã được. Giáo viên vừa duyệt hoặc từ chối
     * thì báo {@code CLASS_REQUEST_NOT_PENDING}.
     */
    @Transactional
    void cancelRequest(Long studentId, Long classroomId) {
        if (memberRepository.deleteByStatus(classroomId, studentId, MemberStatus.PENDING) == 0) {
            throw new BusinessException(ClassroomErrorCode.CLASS_REQUEST_NOT_PENDING);
        }
    }

    private MyClassroomResponse toResponse(Classroom classroom, MemberStatus status) {
        Long teacherId = classroom.getTeacherId();
        return MyClassroomResponse.from(classroom, identityApi.findUsers(List.of(teacherId)).get(teacherId),
                status == MemberStatus.PENDING);
    }

    private void requireNotBlocked(Long studentId, Instant now) {
        List<Instant> recent = failureRepository
                .findTop5ByStudentIdAndFailedAtAfterOrderByFailedAtDesc(studentId, now.minus(JoinAttemptLimiter.LOOKBACK))
                .stream().map(ClassJoinFailure::getFailedAt).toList();
        JoinAttemptLimiter.blockedUntil(recent, now).ifPresent(until -> {
            long minutes = Math.max(1, (Duration.between(now, until).toSeconds() + 59) / 60);
            throw new BusinessException(ClassroomErrorCode.CLASS_CODE_ATTEMPTS_EXCEEDED,
                    "Nhập sai mã lớp quá nhiều lần, thử lại sau khoảng " + minutes + " phút");
        });
    }
}
