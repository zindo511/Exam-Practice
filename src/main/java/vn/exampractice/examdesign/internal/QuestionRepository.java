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
import vn.exampractice.examdesign.dto.Difficulty;
import vn.exampractice.examdesign.dto.QuestionType;

/**
 * Truy vấn và lưu {@link Question}. Mọi truy vấn cho giáo viên đều lọc theo {@code teacherId} và
 * chỉ lấy câu chưa lưu trữ; dùng được partial index {@code ix_design_question_teacher_active}.
 */
interface QuestionRepository extends JpaRepository<Question, Long> {

    /** Câu đang dùng của một giáo viên; không có thì rỗng (không phân biệt "không có" và "của người khác"). */
    Optional<Question> findByIdAndTeacherIdAndArchivedAtIsNull(Long id, Long teacherId);

    /** Số câu chưa lưu trữ của một chuyên đề, dùng cho cây phân loại (ADR-0035). */
    interface TopicCount {
        Long getTopicId();

        long getCount();
    }

    /**
     * Ngân hàng câu hỏi của giáo viên, lọc theo các điều kiện có giá trị.
     *
     * @param pattern      mẫu {@code LIKE} cho nội dung, không phân biệt hoa thường, đã thoát {@code %}, {@code _}
     *                     bằng ký tự {@code !} ({@link QuestionService#containsPattern}); {@code "%"} là không lọc
     * @param type         loại câu; rỗng là mọi loại
     * @param unusedOnly   chỉ lấy câu chưa nằm trong đề nào đang dùng (đề đã lưu trữ không tính)
     * @param subjectId    môn; rỗng là mọi môn (ADR-0035)
     * @param topicId      chuyên đề; rỗng là mọi chuyên đề
     * @param difficulty   mức độ; rỗng là mọi mức độ
     * @param unclassified chỉ lấy câu thiếu chuyên đề hoặc mức độ
     */
    @Query("""
            select q from Question q
            where q.teacherId = :teacherId and q.archivedAt is null
              and lower(q.content) like lower(:pattern) escape '!'
              and (:type is null or q.type = :type)
              and (:unusedOnly = false or not exists (
                  select 1 from Exam e join e.questions eq
                  where e.archivedAt is null and eq.questionId = q.id))
              and (:subjectId is null or exists (
                  select 1 from Topic t where t.id = q.topicId and t.subjectId = :subjectId))
              and (:topicId is null or q.topicId = :topicId)
              and (:difficulty is null or q.difficulty = :difficulty)
              and (:unclassified = false or q.topicId is null or q.difficulty is null)""")
    Page<Question> search(@Param("teacherId") Long teacherId, @Param("pattern") String pattern,
                          @Param("type") QuestionType type, @Param("unusedOnly") boolean unusedOnly,
                          @Param("subjectId") Long subjectId, @Param("topicId") Long topicId,
                          @Param("difficulty") Difficulty difficulty, @Param("unclassified") boolean unclassified,
                          Pageable pageable);

    /**
     * ID các câu đang dùng của giáo viên khớp một quy tắc bốc câu (ADR-0035), theo ID để kết quả ổn định trước khi
     * xáo. {@code difficulty}, {@code type} rỗng là không lọc theo tiêu chí đó.
     */
    @Query("""
            select q.id from Question q
            where q.teacherId = :teacherId and q.archivedAt is null and q.topicId = :topicId
              and (:difficulty is null or q.difficulty = :difficulty)
              and (:type is null or q.type = :type)
            order by q.id""")
    List<Long> findPickableIds(@Param("teacherId") Long teacherId, @Param("topicId") Long topicId,
                               @Param("difficulty") Difficulty difficulty, @Param("type") QuestionType type);

    /** Số câu chưa lưu trữ của từng chuyên đề của giáo viên, một truy vấn cho cả cây. */
    @Query("""
            select q.topicId as topicId, count(q) as count from Question q
            where q.teacherId = :teacherId and q.archivedAt is null and q.topicId is not null
            group by q.topicId""")
    List<TopicCount> countByTopic(@Param("teacherId") Long teacherId);

    long countByTopicIdAndArchivedAtIsNull(Long topicId);

    /** Bỏ chuyên đề khỏi các câu đã lưu trữ trước khi xóa chuyên đề (ADR-0035). */
    @Modifying
    @Query("update Question q set q.topicId = null where q.topicId = :topicId and q.archivedAt is not null")
    int detachArchivedFromTopic(@Param("topicId") Long topicId);

    /** Các câu đang dùng của giáo viên trong {@code ids}; dùng cho phân loại hàng loạt. */
    @Query("select q from Question q where q.id in :ids and q.teacherId = :teacherId and q.archivedAt is null")
    List<Question> findActiveOwned(@Param("teacherId") Long teacherId, @Param("ids") Collection<Long> ids);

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
