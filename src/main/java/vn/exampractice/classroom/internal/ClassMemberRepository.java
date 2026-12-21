package vn.exampractice.classroom.internal;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Thành viên lớp. */
interface ClassMemberRepository extends JpaRepository<ClassMember, Long> {

    Optional<ClassMember> findByClassroomIdAndStudentId(Long classroomId, Long studentId);

    List<ClassMember> findByClassroomIdAndStudentIdIn(Long classroomId, Collection<Long> studentIds);

    /** Các lớp học sinh đang tham gia hoặc đang chờ duyệt. */
    List<ClassMember> findByStudentIdAndStatusIn(Long studentId, Collection<MemberStatus> statuses);

    boolean existsByClassroomIdAndStudentIdAndStatus(Long classroomId, Long studentId, MemberStatus status);

    Page<ClassMember> findByClassroomIdAndStatusOrderByJoinedAtAscIdAsc(Long classroomId, MemberStatus status,
                                                                        Pageable pageable);

    List<ClassMember> findByStudentIdAndStatus(Long studentId, MemberStatus status);

    List<ClassMember> findByClassroomIdInAndStatus(Collection<Long> classroomIds, MemberStatus status);

    long countByClassroomIdAndStatus(Long classroomId, MemberStatus status);

    /** Sĩ số của từng lớp, một truy vấn cho cả danh sách; lớp chưa có ai thì không có dòng. */
    @Query("""
            select m.classroomId as classroomId, count(m) as total
            from ClassMember m
            where m.classroomId in :classroomIds and m.status = :status
            group by m.classroomId""")
    List<MemberCount> countByClassroomIds(@Param("classroomIds") Collection<Long> classroomIds,
                                          @Param("status") MemberStatus status);

    /** Một lớp và sĩ số. */
    interface MemberCount {

        Long getClassroomId();

        long getTotal();
    }
}
