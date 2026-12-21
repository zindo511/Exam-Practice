package vn.exampractice.examination.internal;

import java.util.Collection;
import java.util.List;
import java.util.Set;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Danh sách học sinh đã tham gia kỳ thi. */
interface SessionParticipantRepository extends JpaRepository<SessionParticipant, Long> {

    /** Học sinh đã có tên trong kỳ thi chưa; dùng {@code UNIQUE (session_id, student_id)}. */
    boolean existsBySessionIdAndStudentId(Long sessionId, Long studentId);

    /**
     * Một trang bảng điểm của giáo viên: học sinh đã tham gia, ghép với lần làm mới nhất (nếu có) để lọc, và
     * xếp theo điểm đại diện là điểm cao nhất trong các lần đã kết thúc (ADR-0026).
     *
     * <ul>
     *   <li>{@code notStarted = true}: chỉ học sinh chưa làm lần nào.</li>
     *   <li>{@code status} khác rỗng: chỉ học sinh có lần mới nhất ở trạng thái đó.</li>
     *   <li>{@code everyone = false}: chỉ học sinh trong {@code studentIds}, khi lọc theo lớp (ADR-0037).</li>
     *   <li>Thứ tự cố định: điểm cao trước; chưa có điểm (chưa làm, lần đầu đang làm) xuống cuối; cùng điểm
     *       thì ai vào phòng chờ trước đứng trước. {@code Sort} trong {@code pageable} bị bỏ qua.</li>
     * </ul>
     */
    @Query(value = """
            select p from SessionParticipant p
            left join Attempt a on a.sessionId = p.sessionId and a.studentId = p.studentId and a.latest = true
            where p.sessionId = :sessionId
              and (:notStarted = false or a.id is null)
              and (:status is null or a.status = :status)
              and (:everyone = true or p.studentId in :studentIds)
            order by (select max(b.score) from Attempt b
                      where b.sessionId = p.sessionId and b.studentId = p.studentId) desc nulls last,
                     p.joinedAt asc, p.id asc""",
            countQuery = """
            select count(p) from SessionParticipant p
            left join Attempt a on a.sessionId = p.sessionId and a.studentId = p.studentId and a.latest = true
            where p.sessionId = :sessionId
              and (:notStarted = false or a.id is null)
              and (:status is null or a.status = :status)
              and (:everyone = true or p.studentId in :studentIds)""")
    Page<SessionParticipant> findResultPage(@Param("sessionId") Long sessionId,
                                            @Param("notStarted") boolean notStarted,
                                            @Param("status") AttemptStatus status,
                                            @Param("everyone") boolean everyone,
                                            @Param("studentIds") Collection<Long> studentIds,
                                            Pageable pageable);

    /** Mọi học sinh đã tham gia kỳ thi, ai vào phòng chờ trước đứng trước; cho màn hình giám sát. */
    List<SessionParticipant> findBySessionIdOrderByJoinedAtAscIdAsc(Long sessionId);

    /** ID mọi học sinh đã tham gia kỳ thi, để đếm và để biết ai được giao mà chưa vào. */
    @Query("select p.studentId from SessionParticipant p where p.sessionId = :sessionId")
    Set<Long> findStudentIds(@Param("sessionId") Long sessionId);

    /** Số học sinh đã tham gia của từng kỳ thi trong {@code sessionIds}, một truy vấn cho cả trang danh sách. */
    @Query("""
            select p.sessionId as sessionId, count(p) as total
            from SessionParticipant p
            where p.sessionId in :sessionIds
            group by p.sessionId""")
    List<SessionCount> countBySessionIds(@Param("sessionIds") Collection<Long> sessionIds);

    /** Trong các học sinh {@code studentIds}, bao nhiêu người đã vào từng kỳ thi (ADR-0037). */
    @Query("""
            select p.sessionId as sessionId, count(p) as total
            from SessionParticipant p
            where p.sessionId in :sessionIds and p.studentId in :studentIds
            group by p.sessionId""")
    List<SessionCount> countBySessionIdsAndStudentIds(@Param("sessionIds") Collection<Long> sessionIds,
                                                      @Param("studentIds") Collection<Long> studentIds);

    /** Trong các kỳ thi {@code sessionIds}, học sinh đã vào kỳ thi nào. */
    @Query("select p.sessionId from SessionParticipant p where p.studentId = :studentId and p.sessionId in :sessionIds")
    Set<Long> findJoinedSessionIds(@Param("studentId") Long studentId,
                                   @Param("sessionIds") Collection<Long> sessionIds);

    /** Một kỳ thi và một số đếm, kết quả của các truy vấn đếm theo kỳ thi. */
    interface SessionCount {

        Long getSessionId();

        long getTotal();
    }
}
