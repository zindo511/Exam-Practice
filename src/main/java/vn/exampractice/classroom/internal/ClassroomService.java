package vn.exampractice.classroom.internal;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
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

    ClassroomService(ClassroomRepository classroomRepository, ClassMemberRepository memberRepository,
                     JoinCodeGenerator codeGenerator, IdentityApi identityApi) {
        this.classroomRepository = classroomRepository;
        this.memberRepository = memberRepository;
        this.codeGenerator = codeGenerator;
        this.identityApi = identityApi;
    }

    /** Các lớp của giáo viên, mới nhất trước, kèm sĩ số lấy bằng một truy vấn. */
    @Transactional(readOnly = true)
    List<ClassroomResponse> list(Long teacherId, boolean archived) {
        List<Classroom> classrooms = archived
                ? classroomRepository.findByTeacherIdAndArchivedAtIsNotNullOrderByCreatedAtDescIdDesc(teacherId)
                : classroomRepository.findByTeacherIdAndArchivedAtIsNullOrderByCreatedAtDescIdDesc(teacherId);
        if (classrooms.isEmpty()) {
            return List.of();
        }
        Map<Long, Long> counts = memberRepository
                .countByClassroomIds(classrooms.stream().map(Classroom::getId).toList(), MemberStatus.ACTIVE).stream()
                .collect(Collectors.toMap(ClassMemberRepository.MemberCount::getClassroomId,
                        ClassMemberRepository.MemberCount::getTotal));
        return classrooms.stream()
                .map(classroom -> ClassroomResponse.from(classroom, counts.getOrDefault(classroom.getId(), 0L)))
                .toList();
    }

    @Transactional(readOnly = true)
    ClassroomResponse get(Long teacherId, Long classroomId) {
        return toResponse(findOwned(teacherId, classroomId));
    }

    @Transactional
    ClassroomResponse create(Long teacherId, ClassroomRequest request) {
        Classroom classroom = classroomRepository.save(
                Classroom.create(teacherId, request.name(), uniqueCode(), Instant.now()));
        return ClassroomResponse.from(classroom, 0);
    }

    @Transactional
    ClassroomResponse rename(Long teacherId, Long classroomId, ClassroomRequest request) {
        return change(teacherId, classroomId, classroom -> classroom.rename(request.name()));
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

    /** Xóa học sinh khỏi lớp; học sinh không tự vào lại bằng mã được. */
    @Transactional
    void removeMember(Long teacherId, Long classroomId, Long studentId) {
        findMember(teacherId, classroomId, studentId).remove();
    }

    @Transactional
    void restoreMember(Long teacherId, Long classroomId, Long studentId) {
        findMember(teacherId, classroomId, studentId).restore();
    }

    private ClassroomResponse change(Long teacherId, Long classroomId, Consumer<Classroom> action) {
        Classroom classroom = findOwned(teacherId, classroomId);
        action.accept(classroom);
        return toResponse(classroom);
    }

    private ClassroomResponse toResponse(Classroom classroom) {
        return ClassroomResponse.from(classroom,
                memberRepository.countByClassroomIdAndStatus(classroom.getId(), MemberStatus.ACTIVE));
    }

    private Classroom findOwned(Long teacherId, Long classroomId) {
        return classroomRepository.findByIdAndTeacherId(classroomId, teacherId)
                .orElseThrow(() -> new BusinessException(ClassroomErrorCode.CLASSROOM_NOT_FOUND));
    }

    private ClassMember findMember(Long teacherId, Long classroomId, Long studentId) {
        findOwned(teacherId, classroomId).requireNotArchived();
        return memberRepository.findByClassroomIdAndStudentId(classroomId, studentId)
                .orElseThrow(() -> new BusinessException(ClassroomErrorCode.CLASS_MEMBER_NOT_FOUND));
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
