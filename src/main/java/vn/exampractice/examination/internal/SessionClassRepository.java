package vn.exampractice.examination.internal;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

/** Các lớp được giao kỳ thi. */
interface SessionClassRepository extends JpaRepository<SessionClass, Long> {

    List<SessionClass> findBySessionIdInOrderByIdAsc(Collection<Long> sessionIds);

    boolean existsBySessionIdAndClassroomIdIn(Long sessionId, Collection<Long> classroomIds);
}
