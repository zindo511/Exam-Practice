package vn.exampractice.examdesign.internal;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Truy vấn và lưu {@link Exam}. Mọi truy vấn cho giáo viên đều lọc theo {@code teacherId} và chỉ
 * lấy đề chưa lưu trữ; dùng được partial index {@code ix_design_exam_teacher_active}.
 */
interface ExamRepository extends JpaRepository<Exam, Long> {

    /** Số câu của một đề, dùng cho danh sách đề mà không phải tải danh sách câu của từng đề. */
    interface QuestionCount {
        Long getExamId();

        int getCount();
    }

    /** Số đề chưa lưu trữ trong một thư mục, dùng cho cây thư mục. */
    interface FolderCount {
        Long getFolderId();

        long getCount();
    }

    /** Đề đang dùng của một giáo viên; không có thì rỗng (không phân biệt "không có" và "của người khác"). */
    Optional<Exam> findByIdAndTeacherIdAndArchivedAtIsNull(Long id, Long teacherId);

    /** Danh sách đề của giáo viên, không lọc tiêu đề. */
    Page<Exam> findByTeacherIdAndArchivedAtIsNull(Long teacherId, Pageable pageable);

    /** Đề nằm trực tiếp trong một thư mục (ADR-0028). */
    Page<Exam> findByTeacherIdAndFolderIdAndArchivedAtIsNull(Long teacherId, Long folderId, Pageable pageable);

    long countByFolderIdAndArchivedAtIsNull(Long folderId);

    /** Số đề chưa lưu trữ của từng thư mục của giáo viên, một truy vấn cho cả cây. */
    @Query("""
            select e.folderId as folderId, count(e) as count from Exam e
            where e.teacherId = :teacherId and e.archivedAt is null
            group by e.folderId""")
    List<FolderCount> countByFolder(@Param("teacherId") Long teacherId);

    /** Bỏ thư mục khỏi các đề đã lưu trữ trước khi xóa thư mục (ADR-0028). */
    @Modifying
    @Query("update Exam e set e.folderId = null where e.folderId = :folderId and e.archivedAt is not null")
    int detachArchivedFromFolder(@Param("folderId") Long folderId);

    /**
     * Đề chưa lưu trữ của mọi giáo viên, cho admin (ADR-0030). {@code teacherId} rỗng thì không lọc;
     * {@code pattern} là chuỗi {@code LIKE} chữ thường, không tìm thì truyền {@code "%"}.
     */
    @Query("""
            select e from Exam e
            where e.archivedAt is null
              and (:teacherId is null or e.teacherId = :teacherId)
              and lower(e.title) like :pattern""")
    Page<Exam> searchAll(@Param("teacherId") Long teacherId, @Param("pattern") String pattern, Pageable pageable);

    Optional<Exam> findByIdAndArchivedAtIsNull(Long id);

    long countByArchivedAtIsNull();

    /** Danh sách đề có tiêu đề chứa {@code keyword}, không phân biệt hoa thường. */
    Page<Exam> findByTeacherIdAndArchivedAtIsNullAndTitleContainingIgnoreCase(
            Long teacherId, String keyword, Pageable pageable);

    /**
     * Số câu của nhiều đề trong một truy vấn (README 6.8: gom ID rồi lấy bằng {@code IN}), tránh
     * N+1 khi hiển thị một trang danh sách đề.
     */
    @Query("select e.id as examId, size(e.questions) as count from Exam e where e.id in :examIds")
    List<QuestionCount> countQuestions(@Param("examIds") Collection<Long> examIds);

    /**
     * Trong các đề {@code examIds}, những đề dùng được: của giáo viên này, chưa lưu trữ, có ít nhất 1
     * câu (cùng luật với {@link ExamDesignApiImpl}). Một truy vấn cho cả trang kỳ thi.
     */
    @Query("""
            select e.id from Exam e
            where e.id in :examIds and e.teacherId = :teacherId
              and e.archivedAt is null and e.questions is not empty""")
    List<Long> findUsableIds(@Param("examIds") Collection<Long> examIds, @Param("teacherId") Long teacherId);

    /**
     * Tiêu đề các đề chưa lưu trữ đang chứa câu hỏi này, theo thứ tự chữ cái; dùng index
     * {@code ix_design_exam_question_question}. Rỗng nghĩa là câu không nằm trong đề nào đang dùng.
     */
    @Query("""
            select e.title from Exam e join e.questions q
            where q.questionId = :questionId and e.archivedAt is null
            order by e.title""")
    List<String> findActiveExamTitlesContaining(@Param("questionId") Long questionId);
}
