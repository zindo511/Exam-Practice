package vn.exampractice.examination.internal;

import java.util.List;
import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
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

    SessionResultService(ExamSessionRepository sessionRepository,
                         SessionParticipantRepository participantRepository,
                         AttemptRepository attemptRepository,
                         IdentityApi identityApi) {
        this.sessionRepository = sessionRepository;
        this.participantRepository = participantRepository;
        this.attemptRepository = attemptRepository;
        this.identityApi = identityApi;
    }

    /**
     * Bảng điểm: mọi học sinh đã nhập mã, kể cả người chưa bắt đầu làm bài, kèm bài làm và điểm. Xếp
     * điểm cao trước, chưa có điểm xuống cuối (xem {@link SessionParticipantRepository#findResultPage}).
     *
     * <ol>
     *   <li>Lấy một trang học sinh đã tham gia, đã lọc và xếp theo điểm.</li>
     *   <li>Lấy bài làm của các học sinh trong trang bằng một truy vấn.</li>
     *   <li>Lấy tên của các học sinh trong trang bằng một lần gọi {@link IdentityApi}.</li>
     *   <li>Ghép lại thành từng dòng; tóm tắt tính trên cả kỳ thi.</li>
     * </ol>
     *
     * @param filter lọc theo trạng thái; rỗng thì lấy tất cả
     */
    SessionResultsResponse results(Long teacherId, Long sessionId, ResultFilter filter, Pageable pageable) {
        ExamSession session = findOwned(teacherId, sessionId);

        boolean notStarted = filter == ResultFilter.NOT_STARTED;
        AttemptStatus status = filter == null ? null : filter.attemptStatus();
        Pageable unsorted = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize());
        Page<SessionParticipant> participants =
                participantRepository.findResultPage(sessionId, notStarted, status, unsorted);
        List<Long> studentIds = participants.getContent().stream().map(SessionParticipant::getStudentId).toList();

        Map<Long, StudentAttempts> attemptByStudent = Map.of();
        Map<Long, UserSummary> users = Map.of();
        if (!studentIds.isEmpty()) {
            attemptByStudent = StudentAttempts.byStudent(
                    attemptRepository.findBySessionIdAndStudentIdIn(sessionId, studentIds));
            users = identityApi.findUsers(studentIds);
        }

        Map<Long, StudentAttempts> attemptsById = attemptByStudent;

        Map<Long, UserSummary> usersById = users;
        Page<StudentResultRow> rows = participants.map(participant -> StudentResultRow.from(participant,
                usersById.get(participant.getStudentId()), attemptsById.get(participant.getStudentId())));

        ResultSummary summary = ResultSummary.of(participantRepository.countBySessionId(sessionId),
                attemptRepository.findBySessionId(sessionId));

        return new SessionResultsResponse(session.getId(), session.getTitle(), session.getStatus(),
                session.getMaxScore(), session.getQuestions().size(), summary, PageResponse.from(rows));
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

    /**
     * Thống kê cho trang tổng quan: phân bố điểm và tỉ lệ đúng từng câu, tính trên lần đại diện của mỗi học sinh
     * (xem {@link SessionStatisticsResponse}). Tải các lần đã kết thúc kèm đáp án bằng một truy vấn.
     */
    SessionStatisticsResponse statistics(Long teacherId, Long sessionId) {
        ExamSession session = findOwned(teacherId, sessionId);
        return SessionStatisticsResponse.of(session.getMaxScore(), session.getQuestions(),
                attemptRepository.findFinishedWithAnswers(sessionId));
    }

    private ExamSession findOwned(Long teacherId, Long sessionId) {
        return sessionRepository.findByIdAndTeacherId(sessionId, teacherId)
                .orElseThrow(() -> new BusinessException(ExaminationErrorCode.SESSION_NOT_FOUND));
    }
}
