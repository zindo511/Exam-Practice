package vn.exampractice.examdesign.internal;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

/** Truy vấn và lưu {@link ExamFolder}; mọi truy vấn lọc theo giáo viên. */
interface ExamFolderRepository extends JpaRepository<ExamFolder, Long> {

    /** Cả cây thư mục của giáo viên; mỗi người chỉ vài chục thư mục nên không phân trang. */
    List<ExamFolder> findByTeacherIdOrderByNameAsc(Long teacherId);

    Optional<ExamFolder> findByIdAndTeacherId(Long id, Long teacherId);

    boolean existsByIdAndTeacherId(Long id, Long teacherId);
}
