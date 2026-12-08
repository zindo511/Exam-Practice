package vn.exampractice.examination.internal;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Truy vấn và lưu {@link ExamSession}. Truy vấn cho giáo viên luôn lọc theo {@code teacherId}; truy
 * vấn cho học sinh đi qua danh sách tham gia ({@link SessionParticipant}).
 */
interface ExamSessionRepository extends JpaRepository<ExamSession, Long> {

    /** Kỳ thi của một giáo viên; không có thì rỗng (không phân biệt "không có" và "của người khác"). */
    Optional<ExamSession> findByIdAndTeacherId(Long id, Long teacherId);

    Page<ExamSession> findByTeacherId(Long teacherId, Pageable pageable);

    Page<ExamSession> findByTeacherIdAndStatus(Long teacherId, SessionStatus status, Pageable pageable);

    /**
     * Ô tìm của danh sách kỳ thi: tên hoặc mã tham gia chứa {@code pattern} (đã viết thường, bọc {@code %}),
     * kèm lọc trạng thái nếu có.
     */
    @Query("""
            select s from ExamSession s
            where s.teacherId = :teacherId
              and (:status is null or s.status = :status)
              and (lower(s.title) like :pattern or lower(s.accessCode) like :pattern)""")
    Page<ExamSession> search(@Param("teacherId") Long teacherId, @Param("status") SessionStatus status,
                             @Param("pattern") String pattern, Pageable pageable);

    /**
     * Kỳ thi của mọi giáo viên, cho admin (ADR-0030). {@code teacherId}, {@code status} rỗng thì không lọc;
     * {@code pattern} như {@link #search}, không tìm thì truyền {@code "%"}.
     */
    @Query("""
            select s from ExamSession s
            where (:teacherId is null or s.teacherId = :teacherId)
              and (:status is null or s.status = :status)
              and (lower(s.title) like :pattern or lower(s.accessCode) like :pattern)""")
    Page<ExamSession> searchAll(@Param("teacherId") Long teacherId, @Param("status") SessionStatus status,
                                @Param("pattern") String pattern, Pageable pageable);

    long countByStatus(SessionStatus status);

    boolean existsByAccessCode(String accessCode);

    Optional<ExamSession> findByAccessCode(String accessCode);

    /**
     * Các kỳ thi một học sinh đã tham gia, lấy bằng một truy vấn (danh sách tăng dần theo thời gian
     * nên có phân trang, README 6.8).
     */
    @Query("""
            select s from ExamSession s
            where s.id in (select p.sessionId from SessionParticipant p where p.studentId = :studentId)""")
    Page<ExamSession> findJoinedBy(@Param("studentId") Long studentId, Pageable pageable);

    /**
     * Tab "Sắp tới" ({@link MySessionScope#UPCOMING}): kỳ thi đã tham gia, chưa mở hoặc đang mở, mà học
     * sinh chưa có lần làm mới nhất đã kết thúc (ADR-0026). Bù đúng với {@link #findPastJoinedBy}.
     */
    @Query("""
            select s from ExamSession s
            where s.id in (select p.sessionId from SessionParticipant p where p.studentId = :studentId)
              and s.status in (vn.exampractice.examination.internal.SessionStatus.SCHEDULED,
                               vn.exampractice.examination.internal.SessionStatus.OPEN)
              and not exists (
                  select 1 from Attempt a
                  where a.sessionId = s.id and a.studentId = :studentId and a.latest = true
                    and a.status <> vn.exampractice.examination.internal.AttemptStatus.IN_PROGRESS)""")
    Page<ExamSession> findUpcomingJoinedBy(@Param("studentId") Long studentId, Pageable pageable);

    /**
     * Tab "Lịch sử" ({@link MySessionScope#PAST}): kỳ thi đã tham gia mà lần làm mới nhất của học sinh đã
     * kết thúc, hoặc kỳ thi đã đóng hay bị hủy. Còn lượt làm lại thì học sinh làm lại từ tab này (ADR-0026).
     */
    @Query("""
            select s from ExamSession s
            where s.id in (select p.sessionId from SessionParticipant p where p.studentId = :studentId)
              and (s.status in (vn.exampractice.examination.internal.SessionStatus.CLOSED,
                                vn.exampractice.examination.internal.SessionStatus.CANCELLED)
                   or exists (
                       select 1 from Attempt a
                       where a.sessionId = s.id and a.studentId = :studentId and a.latest = true
                         and a.status <> vn.exampractice.examination.internal.AttemptStatus.IN_PROGRESS))""")
    Page<ExamSession> findPastJoinedBy(@Param("studentId") Long studentId, Pageable pageable);

    /**
     * Kỳ thi job cần mở: đã tới giờ mở, chưa tới giờ đóng. Chỉ trả ID; mỗi kỳ thi được xử lý trong
     * transaction riêng (ADR-0013). Dùng partial index {@code ix_exam_session_scheduled_start}.
     */
    @Query("""
            select s.id from ExamSession s
            where s.status = vn.exampractice.examination.internal.SessionStatus.SCHEDULED
              and s.startAt <= :now and s.endAt > :now
            order by s.startAt, s.id""")
    List<Long> findIdsDueToOpen(@Param("now") Instant now, Limit limit);

    /**
     * Kỳ thi job cần đóng (đang mở) hoặc hủy (chưa từng mở), có giờ đóng trước {@code cutoff}, và không
     * còn bài đang làm nào có hạn chót từ {@code cutoff} trở đi (bài được cộng giờ vượt giờ đóng, ADR-0018).
     * Dùng partial index {@code ix_exam_session_active_end}.
     */
    @Query("""
            select s.id from ExamSession s
            where s.status in (vn.exampractice.examination.internal.SessionStatus.SCHEDULED,
                               vn.exampractice.examination.internal.SessionStatus.OPEN)
              and s.endAt < :cutoff
              and not exists (
                  select 1 from Attempt a
                  where a.sessionId = s.id
                    and a.status = vn.exampractice.examination.internal.AttemptStatus.IN_PROGRESS
                    and a.deadline >= :cutoff)
            order by s.endAt, s.id""")
    List<Long> findIdsDueToClose(@Param("cutoff") Instant cutoff, Limit limit);
}
