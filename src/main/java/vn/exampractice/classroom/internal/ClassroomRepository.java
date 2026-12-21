package vn.exampractice.classroom.internal;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Lớp học. */
interface ClassroomRepository extends JpaRepository<Classroom, Long> {

    Optional<Classroom> findByIdAndTeacherId(Long id, Long teacherId);

    Optional<Classroom> findByJoinCode(String joinCode);

    boolean existsByJoinCode(String joinCode);

    List<Classroom> findByTeacherIdAndArchivedAtIsNullOrderByCreatedAtDescIdDesc(Long teacherId);

    List<Classroom> findByTeacherIdAndArchivedAtIsNotNullOrderByCreatedAtDescIdDesc(Long teacherId);

    List<Classroom> findByIdInAndTeacherIdAndArchivedAtIsNull(Collection<Long> ids, Long teacherId);

    /** Các lớp chưa lưu trữ mà học sinh đang là thành viên, theo tên. */
    @Query("""
            select c from Classroom c
            where c.archivedAt is null
              and c.id in (select m.classroomId from ClassMember m
                           where m.studentId = :studentId
                             and m.status = vn.exampractice.classroom.internal.MemberStatus.ACTIVE)
            order by c.name asc, c.id asc""")
    List<Classroom> findJoinedBy(@Param("studentId") Long studentId);
}
