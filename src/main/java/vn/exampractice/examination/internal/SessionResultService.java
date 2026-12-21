package vn.exampractice.examination.internal;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.examination.dto.SessionClassroom;
import vn.exampractice.identity.IdentityApi;
import vn.exampractice.identity.dto.UserSummary;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.web.PageResponse;

/**
 * Giáo viên xem kết quả kỳ thi: bảng điểm và chi tiết từng bài làm. Chỉ đọc.
 *
 * <p>Chỉ giáo viên sở hữu kỳ thi mới xem được; kỳ thi của người khác báo {@code SESSION_NOT_FOUND}
 * (404), giống {@link ExamSessionService}. Tên học sinh lấy qua {@link IdentityApi}, gom ID của cả
 * trang gọi một lần (ADR-0007).
 */
@Service
@Transactional(readOnly = true)
class SessionResultService {

    private final ExamSessionRepository sessionRepository;
    private final SessionParticipantRepository participantRepository;
    private final AttemptRepository attemptRepository;
    private final IdentityApi identityApi;
    private final SessionClassrooms sessionClassrooms;

    SessionResultService(ExamSessionRepository sessionRepository,
                         SessionParticipantRepository participantRepository,
                         AttemptRepository attemptRepository,
                         IdentityApi identityApi,
                         SessionClassrooms sessionClassrooms) {
        this.sessionRepository = sessionRepository;
        this.participantRepository = participantRepository;
        this.attemptRepository = attemptRepository;
        this.identityApi = identityApi;
        this.sessionClassrooms = sessionClassrooms;
    }

    /**
     * Bảng điểm: mọi học sinh đã vào kỳ thi, kể cả người chưa bắt đầu làm bài, kèm bài làm và điểm. Xếp điểm cao
     * trước, chưa có điểm xuống sau (xem {@link SessionParticipantRepository#findResultPage}); người được giao qua
     * lớp mà chưa vào nằm cuối cùng (ADR-0037).
     *
     * <ol>
     *   <li>Lấy một trang học sinh đã tham gia, đã lọc và xếp theo điểm.</li>
     *   <li>Trang còn chỗ thì điền tiếp người chưa vào.</li>
     *   <li>Lấy bài làm và tên của các học sinh trong trang, mỗi thứ một lần gọi.</li>
     *   <li>Ghép lại thành từng dòng; tóm tắt tính trên cả kỳ thi, hoặc cả lớp đang lọc.</li>
     * </ol>
     *
     * @param filter      lọc theo trạng thái; rỗng thì lấy tất cả
     * @param classroomId chỉ lấy học sinh của lớp này; rỗng thì lấy tất cả
     */
    SessionResultsResponse results(Long teacherId, Long sessionId, ResultFilter filter, Long classroomId,
                                   Pageable pageable) {
        ExamSession session = findOwned(teacherId, sessionId);
        boolean everyone = classroomId == null;
        List<SessionClassroom> classrooms = sessionClassrooms.studentsByClass(session).stream()
                .filter(c -> everyone || c.id().equals(classroomId)).toList();
        Set<Long> joined = participantRepository.findStudentIds(sessionId);
        List<Long> notJoined = SessionClassrooms.notJoined(classrooms, joined);
        Set<Long> inClass = classrooms.stream().flatMap(c -> c.studentIds().stream()).collect(Collectors.toSet());

        Pageable unsorted = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize());
        Page<SessionParticipant> participants = filter == ResultFilter.NOT_JOINED ? Page.empty(unsorted)
                : participantRepository.findResultPage(sessionId, filter == ResultFilter.NOT_STARTED,
                        filter == null ? null : filter.attemptStatus(), everyone, everyone ? Set.of() : inClass,
                        unsorted);
        List<Long> joinedIds = participants.getContent().stream().map(SessionParticipant::getStudentId).toList();

        List<Long> listed = filter == null || filter == ResultFilter.NOT_JOINED ? notJoined : List.of();
        List<Long> notJoinedIds = listed.stream()
                .skip(Math.max(0, unsorted.getOffset() - participants.getTotalElements()))
                .limit(unsorted.getPageSize() - joinedIds.size())
                .toList();

        List<Long> studentIds = Stream.concat(joinedIds.stream(), notJoinedIds.stream()).toList();
        Map<Long, UserSummary> users = studentIds.isEmpty() ? Map.of() : identityApi.findUsers(studentIds);
        Map<Long, StudentAttempts> attempts = joinedIds.isEmpty() ? Map.of() : StudentAttempts.byStudent(
                attemptRepository.findBySessionIdAndStudentIdIn(sessionId, joinedIds));

        List<StudentResultRow> rows = new ArrayList<>();
        for (SessionParticipant participant : participants) {
            Long studentId = participant.getStudentId();
            rows.add(StudentResultRow.from(participant, users.get(studentId), attempts.get(studentId)));
        }
        notJoinedIds.forEach(studentId -> rows.add(StudentResultRow.notJoined(studentId, users.get(studentId))));

        List<Attempt> counted = attemptRepository.findBySessionId(sessionId).stream()
                .filter(attempt -> everyone || inClass.contains(attempt.getStudentId())).toList();
        ResultSummary summary = ResultSummary.of(everyone ? joined.size() : inClass.size() - notJoined.size(),
                notJoined.size(), counted);

        return new SessionResultsResponse(session.getId(), session.getTitle(), session.getStatus(),
                session.getMaxScore(), session.getQuestions().size(), summary,
                PageResponse.from(new PageImpl<>(rows, unsorted, participants.getTotalElements() + listed.size())));
    }

    /**
     * Các lần làm trong kỳ thi (ADR-0026), theo học sinh rồi theo thứ tự lần làm; bấm vào một dòng của bảng điểm
     * thì lấy các lần của học sinh đó.
     *
     * @param studentId chỉ lấy các lần của học sinh này; rỗng thì lấy của mọi học sinh
     */
    List<AttemptListItem> attempts(Long teacherId, Long sessionId, Long studentId) {
        findOwned(teacherId, sessionId);
        List<Attempt> attempts = studentId == null
                ? attemptRepository.findBySessionIdOrderByStudentIdAscAttemptNumberAsc(sessionId)
                : attemptRepository.findBySessionIdAndStudentIdOrderByAttemptNumberAsc(sessionId, studentId);
        return attempts.stream().map(AttemptListItem::forTeacher).toList();
    }

    /** Chi tiết một bài làm: từng câu, học sinh chọn gì, đáp án đúng. */
    TeacherAttemptResponse attempt(Long teacherId, Long sessionId, Long attemptId) {
        ExamSession session = findOwned(teacherId, sessionId);
        Attempt attempt = attemptRepository.findByIdAndSessionId(attemptId, sessionId)
                .orElseThrow(() -> new BusinessException(ExaminationErrorCode.ATTEMPT_NOT_FOUND));
        UserSummary user = identityApi.findUsers(List.of(attempt.getStudentId())).get(attempt.getStudentId());
        return TeacherAttemptResponse.of(attempt, session, user);
    }

    private ExamSession findOwned(Long teacherId, Long sessionId) {
        return sessionRepository.findByIdAndTeacherId(sessionId, teacherId)
                .orElseThrow(() -> new BusinessException(ExaminationErrorCode.SESSION_NOT_FOUND));
    }
}
