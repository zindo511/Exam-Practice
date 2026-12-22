package vn.exampractice.classroom.internal;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Consumer;
import java.util.stream.Collectors;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.classroom.event.ClassMembersApprovedEvent;
import vn.exampractice.identity.IdentityApi;
import vn.exampractice.identity.dto.UserSummary;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.web.PageResponse;

/**
 * Giáo viên quản lý lớp và thành viên (ADR-0037). Mọi hàm nhận {@code teacherId} của người gọi; lớp của giáo viên
 * khác báo {@code CLASSROOM_NOT_FOUND}.
 */
@Service
class ClassroomService {

    private static final int MAX_CODE_ATTEMPTS = 10;

    private final ClassroomRepository classroomRepository;
    private final ClassMemberRepository memberRepository;
    private final JoinCodeGenerator codeGenerator;
    private final IdentityApi identityApi;
    private final ApplicationEventPublisher events;

    ClassroomService(ClassroomRepository classroomRepository, ClassMemberRepository memberRepository,
                     JoinCodeGenerator codeGenerator, IdentityApi identityApi, ApplicationEventPublisher events) {
        this.classroomRepository = classroomRepository;
        this.memberRepository = memberRepository;
        this.codeGenerator = codeGenerator;
        this.identityApi = identityApi;
        this.events = events;
    }

    /** Các lớp của giáo viên, mới nhất trước, kèm sĩ số và số người chờ duyệt, mỗi số một truy vấn. */
    @Transactional(readOnly = true)
    List<ClassroomResponse> list(Long teacherId, boolean archived) {
        List<Classroom> classrooms = archived
                ? classroomRepository.findByTeacherIdAndArchivedAtIsNotNullOrderByCreatedAtDescIdDesc(teacherId)
                : classroomRepository.findByTeacherIdAndArchivedAtIsNullOrderByCreatedAtDescIdDesc(teacherId);
        if (classrooms.isEmpty()) {
            return List.of();
        }
        List<Long> ids = classrooms.stream().map(Classroom::getId).toList();
        Map<Long, Long> members = countMembers(ids, MemberStatus.ACTIVE);
        Map<Long, Long> pending = countMembers(ids, MemberStatus.PENDING);
        return classrooms.stream()
                .map(classroom -> ClassroomResponse.from(classroom, members.getOrDefault(classroom.getId(), 0L),
                        pending.getOrDefault(classroom.getId(), 0L)))
                .toList();
    }

    @Transactional(readOnly = true)
    ClassroomResponse get(Long teacherId, Long classroomId) {
        return toResponse(findOwned(teacherId, classroomId));
    }

    @Transactional
    ClassroomResponse create(Long teacherId, ClassroomRequest request) {
        if (isNameTaken(teacherId, request.name(), null)) {
            throw new BusinessException(ClassroomErrorCode.CLASSROOM_NAME_TAKEN);
        }
        Classroom classroom = classroomRepository.save(
                Classroom.create(teacherId, request.name(), uniqueCode(), Instant.now()));
        return ClassroomResponse.from(classroom, 0, 0);
    }

    @Transactional
    ClassroomResponse rename(Long teacherId, Long classroomId, ClassroomRequest request) {
        return change(teacherId, classroomId, classroom -> {
            classroom.requireNotArchived();
            if (isNameTaken(teacherId, request.name(), classroomId)) {
                throw new BusinessException(ClassroomErrorCode.CLASSROOM_NAME_TAKEN);
            }
            classroom.rename(request.name());
        });
    }

    @Transactional
    ClassroomResponse lockJoin(Long teacherId, Long classroomId) {
        return change(teacherId, classroomId, Classroom::lockJoin);
    }

    @Transactional
    ClassroomResponse unlockJoin(Long teacherId, Long classroomId) {
        return change(teacherId, classroomId, Classroom::unlockJoin);
    }

    @Transactional
    ClassroomResponse changeJoinCode(Long teacherId, Long classroomId) {
        return change(teacherId, classroomId, classroom -> classroom.changeJoinCode(uniqueCode()));
    }

    /** Lưu trữ lớp: không nhận thành viên, không giao bài mới; bài đã giao vẫn chạy. */
    @Transactional
    void archive(Long teacherId, Long classroomId) {
        findOwned(teacherId, classroomId).archive(Instant.now());
    }

    /**
     * Khôi phục lớp đã lưu trữ; thành viên, mã lớp và kỳ thi đã giao còn nguyên. Tên đã được lớp khác dùng lại thì
     * phải đổi tên lớp kia trước.
     */
    @Transactional
    ClassroomResponse unarchive(Long teacherId, Long classroomId) {
        return change(teacherId, classroomId, classroom -> {
            if (classroom.isArchived() && isNameTaken(teacherId, classroom.getName(), classroomId)) {
                throw new BusinessException(ClassroomErrorCode.CLASSROOM_NAME_TAKEN,
                        "Bạn đang có lớp khác tên " + classroom.getName() + ". Hãy đổi tên lớp đó rồi khôi phục lại.");
            }
            classroom.unarchive();
        });
    }

    /**
     * Một trang thành viên, ai vào trước đứng trước; {@code Sort} trong {@code pageable} bị bỏ qua. Tên lấy qua
     * {@link IdentityApi}, gọi một lần cho cả trang.
     */
    @Transactional(readOnly = true)
    PageResponse<ClassMemberResponse> members(Long teacherId, Long classroomId, MemberStatus status,
                                              Pageable pageable) {
        findOwned(teacherId, classroomId);
        Page<ClassMember> members = memberRepository.findByClassroomIdAndStatusOrderByJoinedAtAscIdAsc(classroomId,
                status, PageRequest.of(pageable.getPageNumber(), pageable.getPageSize()));
        Map<Long, UserSummary> users = members.isEmpty() ? Map.of()
                : identityApi.findUsers(members.getContent().stream().map(ClassMember::getStudentId).toList());
        return PageResponse.from(members.map(member ->
                ClassMemberResponse.from(member, users.get(member.getStudentId()))));
    }

    /** Từ chối người chờ duyệt, hoặc xóa học sinh khỏi lớp; học sinh không tự vào lại bằng mã được. */
    @Transactional
    void removeMember(Long teacherId, Long classroomId, Long studentId) {
        findOwned(teacherId, classroomId).requireNotArchived();
        memberRepository.findByClassroomIdAndStudentId(classroomId, studentId)
                .orElseThrow(() -> new BusinessException(ClassroomErrorCode.CLASS_MEMBER_NOT_FOUND))
                .remove();
    }

    /** Cho các học sinh vào lớp; có ai chưa từng nhập mã lớp thì báo lỗi và không duyệt ai. */
    @Transactional
    void approveMembers(Long teacherId, Long classroomId, Collection<Long> studentIds) {
        Classroom classroom = findOwned(teacherId, classroomId);
        classroom.requireNotArchived();
        Set<Long> wanted = Set.copyOf(studentIds);
        List<ClassMember> members = memberRepository.findByClassroomIdAndStudentIdIn(classroomId, wanted);
        if (members.size() < wanted.size()) {
            throw new BusinessException(ClassroomErrorCode.CLASS_MEMBER_NOT_FOUND);
        }
        List<Long> approved = members.stream()
                .filter(member -> member.getStatus() != MemberStatus.ACTIVE)
                .map(ClassMember::getStudentId).toList();
        Instant now = Instant.now();
        members.forEach(member -> member.approve(now));
        if (!approved.isEmpty()) {
            events.publishEvent(new ClassMembersApprovedEvent(classroomId, classroom.getName(), approved));
        }
    }

    private ClassroomResponse change(Long teacherId, Long classroomId, Consumer<Classroom> action) {
        Classroom classroom = findOwned(teacherId, classroomId);
        action.accept(classroom);
        return toResponse(classroom);
    }

    /** Có lớp đang dùng khác trùng tên không; {@code exceptId} là chính lớp đang sửa, rỗng khi tạo mới. */
    private boolean isNameTaken(Long teacherId, String name, Long exceptId) {
        return classroomRepository.findByTeacherIdAndArchivedAtIsNullOrderByCreatedAtDescIdDesc(teacherId).stream()
                .anyMatch(other -> !other.getId().equals(exceptId) && other.hasSameName(name));
    }

    private ClassroomResponse toResponse(Classroom classroom) {
        return ClassroomResponse.from(classroom,
                memberRepository.countByClassroomIdAndStatus(classroom.getId(), MemberStatus.ACTIVE),
                memberRepository.countByClassroomIdAndStatus(classroom.getId(), MemberStatus.PENDING));
    }

    private Map<Long, Long> countMembers(List<Long> classroomIds, MemberStatus status) {
        return memberRepository.countByClassroomIds(classroomIds, status).stream()
                .collect(Collectors.toMap(ClassMemberRepository.MemberCount::getClassroomId,
                        ClassMemberRepository.MemberCount::getTotal));
    }

    private Classroom findOwned(Long teacherId, Long classroomId) {
        return classroomRepository.findByIdAndTeacherId(classroomId, teacherId)
                .orElseThrow(() -> new BusinessException(ClassroomErrorCode.CLASSROOM_NOT_FOUND));
    }

    private String uniqueCode() {
        for (int attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
            String code = codeGenerator.next();
            if (!classroomRepository.existsByJoinCode(code)) {
                return code;
            }
        }
        throw new IllegalStateException("Could not generate a unique join code");
    }
}
