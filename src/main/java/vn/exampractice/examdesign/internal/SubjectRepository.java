package vn.exampractice.examdesign.internal;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

/** Truy vấn và lưu {@link Subject}; mọi truy vấn lọc theo giáo viên. */
interface SubjectRepository extends JpaRepository<Subject, Long> {

    /** Mọi môn của giáo viên; mỗi người chỉ vài môn nên không phân trang. */
    List<Subject> findByTeacherIdOrderByNameAsc(Long teacherId);

    Optional<Subject> findByIdAndTeacherId(Long id, Long teacherId);
}
