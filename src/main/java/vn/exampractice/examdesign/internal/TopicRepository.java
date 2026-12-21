package vn.exampractice.examdesign.internal;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Truy vấn và lưu {@link Topic}. Chuyên đề không có {@code teacher_id}: quyền xét qua môn chứa nó. */
interface TopicRepository extends JpaRepository<Topic, Long> {

    /** Chuyên đề của mọi môn trong {@code subjectIds}, theo tên. */
    List<Topic> findBySubjectIdInOrderByNameAsc(Collection<Long> subjectIds);

    List<Topic> findBySubjectId(Long subjectId);

    boolean existsBySubjectId(Long subjectId);

    /** Chuyên đề thuộc một môn của giáo viên này; không có thì rỗng (không phân biệt "không có" và "của người khác"). */
    @Query("""
            select t from Topic t
            where t.id = :id and exists (
                select 1 from Subject s where s.id = t.subjectId and s.teacherId = :teacherId)""")
    Optional<Topic> findOwned(@Param("id") Long id, @Param("teacherId") Long teacherId);
}
