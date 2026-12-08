package vn.exampractice.examdesign.internal;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.exampractice.examdesign.dto.QuestionType;

/**
 * Truy vấn và lưu {@link Question}. Mọi truy vấn cho giáo viên đều lọc theo {@code teacherId} và
 * chỉ lấy câu chưa lưu trữ; dùng được partial index {@code ix_design_question_teacher_active}.
 */
interface QuestionRepository extends JpaRepository<Question, Long> {

    /** Câu đang dùng của một giáo viên; không có thì rỗng (không phân biệt "không có" và "của người khác"). */
    Optional<Question> findByIdAndTeacherIdAndArchivedAtIsNull(Long id, Long teacherId);

    /**
     * Ngân hàng câu hỏi của giáo viên, lọc theo các điều kiện có giá trị.
     *
     * @param pattern    mẫu {@code LIKE} cho nội dung, không phân biệt hoa thường, đã thoát {@code %}, {@code _}
     *                   bằng ký tự {@code !} ({@link QuestionService#containsPattern}); {@code "%"} là không lọc
     * @param type       loại câu; rỗng là mọi loại
     * @param unusedOnly chỉ lấy câu chưa nằm trong đề nào đang dùng (đề đã lưu trữ không tính)
     */
    @Query("""
            select q from Question q
            where q.teacherId = :teacherId and q.archivedAt is null
              and lower(q.content) like lower(:pattern) escape '!'
              and (:type is null or q.type = :type)
              and (:unusedOnly = false or not exists (
                  select 1 from Exam e join e.questions eq
                  where e.archivedAt is null and eq.questionId = q.id))""")
    Page<Question> search(@Param("teacherId") Long teacherId, @Param("pattern") String pattern,
                          @Param("type") QuestionType type, @Param("unusedOnly") boolean unusedOnly,
                          Pageable pageable);

    /**
     * Câu đang dùng của giáo viên có nội dung trùng một trong {@code lowerContents}, không phân biệt hoa thường.
     * {@code lowerContents} đã được chuyển sang chữ thường; nội dung lưu trong bảng đã bỏ khoảng trắng hai đầu.
     */
    @Query("select q from Question q where q.teacherId = :teacherId and q.archivedAt is null"
            + " and lower(q.content) in :lowerContents order by q.id")
    List<Question> findActiveByLowerContent(@Param("teacherId") Long teacherId,
                                            @Param("lowerContents") Collection<String> lowerContents);

    /** Trong {@code ids}, những ID là câu đang dùng của giáo viên; dùng để kiểm tra câu đưa vào đề. */
    @Query("select q.id from Question q where q.id in :ids and q.teacherId = :teacherId and q.archivedAt is null")
    List<Long> findActiveIdsOwnedBy(@Param("teacherId") Long teacherId, @Param("ids") Collection<Long> ids);

    /** Số câu hỏi chưa lưu trữ của mọi giáo viên, cho trang tổng quan của admin (ADR-0030). */
    long countByArchivedAtIsNull();
}
