package vn.exampractice.examination.internal;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Danh sách học sinh được giao, chụp lúc đóng kỳ thi. */
interface SessionRosterRepository extends JpaRepository<SessionRosterEntry, Long> {

    /** Danh sách được giao của một kỳ thi đã đóng, theo thứ tự lúc chụp. */
    List<SessionRosterEntry> findBySessionIdOrderByIdAsc(Long sessionId);

    /** Sĩ số của một lớp trong từng kỳ thi đã đóng, và bao nhiêu người trong đó đã vào thi. */
    @Query("""
            select r.sessionId as sessionId, count(r) as assigned, count(p) as joined
            from SessionRosterEntry r
            left join SessionParticipant p on p.sessionId = r.sessionId and p.studentId = r.studentId
            where r.classroomId = :classroomId and r.sessionId in :sessionIds
            group by r.sessionId""")
    List<RosterCount> countBySessionIds(@Param("classroomId") Long classroomId,
                                        @Param("sessionIds") Collection<Long> sessionIds);

    /** Một kỳ thi, sĩ số và số người đã vào thi. */
    interface RosterCount {

        Long getSessionId();

        long getAssigned();

        long getJoined();
    }
}
