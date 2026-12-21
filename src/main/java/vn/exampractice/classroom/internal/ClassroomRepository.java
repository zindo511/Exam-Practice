package vn.exampractice.classroom.internal;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

/** Lớp học. */
interface ClassroomRepository extends JpaRepository<Classroom, Long> {

    Optional<Classroom> findByIdAndTeacherId(Long id, Long teacherId);

    Optional<Classroom> findByJoinCode(String joinCode);

    boolean existsByJoinCode(String joinCode);

    List<Classroom> findByTeacherIdAndArchivedAtIsNullOrderByCreatedAtDescIdDesc(Long teacherId);

    List<Classroom> findByTeacherIdAndArchivedAtIsNotNullOrderByCreatedAtDescIdDesc(Long teacherId);

    List<Classroom> findByIdInAndTeacherIdAndArchivedAtIsNull(Collection<Long> ids, Long teacherId);

    List<Classroom> findByIdInAndArchivedAtIsNullOrderByNameAscIdAsc(Collection<Long> ids);
}
