package vn.exampractice.classroom.internal;

import java.time.Instant;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

/** Các lần nhập sai mã lớp. */
interface ClassJoinFailureRepository extends JpaRepository<ClassJoinFailure, Long> {

    /** Tối đa 5 lần sai gần nhất của học sinh từ {@code since} tới giờ, mới nhất trước. */
    List<ClassJoinFailure> findTop5ByStudentIdAndFailedAtAfterOrderByFailedAtDesc(Long studentId, Instant since);
}
