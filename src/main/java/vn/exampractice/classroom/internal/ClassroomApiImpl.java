package vn.exampractice.classroom.internal;

import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.classroom.ClassroomApi;
import vn.exampractice.classroom.dto.ClassroomStudent;
import vn.exampractice.classroom.dto.ClassroomSummary;

/** Cài đặt {@link ClassroomApi}; chỉ đọc. */
@Service
@Transactional(readOnly = true)
class ClassroomApiImpl implements ClassroomApi {

    private final ClassroomRepository classroomRepository;
    private final ClassMemberRepository memberRepository;

    ClassroomApiImpl(ClassroomRepository classroomRepository, ClassMemberRepository memberRepository) {
        this.classroomRepository = classroomRepository;
        this.memberRepository = memberRepository;
    }

    @Override
    public List<ClassroomSummary> findAssignableClassrooms(Collection<Long> classroomIds, Long teacherId) {
        if (classroomIds.isEmpty()) {
            return List.of();
        }
        return classroomRepository.findByIdInAndTeacherIdAndArchivedAtIsNull(classroomIds, teacherId).stream()
                .map(classroom -> new ClassroomSummary(classroom.getId(), classroom.getName()))
                .toList();
    }

    @Override
    public Set<Long> findClassroomIdsOfStudent(Long studentId) {
        return memberRepository.findByStudentIdAndStatus(studentId, MemberStatus.ACTIVE).stream()
                .map(ClassMember::getClassroomId)
                .collect(Collectors.toUnmodifiableSet());
    }

    @Override
    public List<ClassroomStudent> findStudents(Collection<Long> classroomIds) {
        if (classroomIds.isEmpty()) {
            return List.of();
        }
        return memberRepository.findByClassroomIdInAndStatus(classroomIds, MemberStatus.ACTIVE).stream()
                .map(member -> new ClassroomStudent(member.getClassroomId(), member.getStudentId()))
                .toList();
    }
}
