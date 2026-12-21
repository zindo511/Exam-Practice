package vn.exampractice.proctoring.internal;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.examination.ExaminationApi;
import vn.exampractice.examination.dto.AttemptSummary;
import vn.exampractice.examination.dto.SessionAttempts;
import vn.exampractice.identity.IdentityApi;
import vn.exampractice.identity.dto.UserSummary;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.web.PageResponse;

/** Màn hình giám sát của giáo viên (ADR-0011). Chỉ đọc. */
@Service
class MonitorService {

    private static final List<ProctorEventType> VIOLATION_TYPES =
            Arrays.stream(ProctorEventType.values()).filter(ProctorEventType::isViolation).toList();

    private final ExaminationApi examinationApi;
    private final IdentityApi identityApi;
    private final ProctorEventRepository eventRepository;
    private final ProctorPresenceRepository presenceRepository;

    MonitorService(ExaminationApi examinationApi, IdentityApi identityApi,
                   ProctorEventRepository eventRepository, ProctorPresenceRepository presenceRepository) {
        this.examinationApi = examinationApi;
        this.identityApi = identityApi;
        this.eventRepository = eventRepository;
        this.presenceRepository = presenceRepository;
    }

    /**
     * Bảng giám sát cả lớp. Kỳ thi không tồn tại hoặc của giáo viên khác báo {@code SESSION_NOT_FOUND}.
     *
     * <ol>
     *   <li>Hỏi examination: học sinh nào đã tham gia, ai được giao mà chưa vào, trạng thái và tiến độ từng bài.</li>
     *   <li>Hỏi identity: tên của các học sinh, một lần gọi.</li>
     *   <li>Đếm vi phạm của từng bài từ nhật ký, một truy vấn.</li>
     *   <li>Nếu kỳ thi bật giám sát, đọc heartbeat gần nhất từ {@code proctor_presence}, một truy vấn.</li>
     *   <li>Ghép lại thành từng dòng và tính trạng thái kết nối theo giờ server hiện tại.</li>
     * </ol>
     */
    @Transactional(readOnly = true)
    MonitorResponse monitor(Long teacherId, Long sessionId) {
        SessionAttempts session = findOwned(teacherId, sessionId);
        Instant now = Instant.now();

        List<Long> studentIds = session.attempts().stream().map(AttemptSummary::studentId).toList();
        Map<Long, UserSummary> users = identityApi.findUsers(studentIds);
        Map<Long, Long> violationsByAttempt = countViolations(sessionId);
        Map<Long, ProctorPresence> presenceByAttempt = session.proctored() ? loadPresence(sessionId) : Map.of();

        List<MonitorRow> rows = new ArrayList<>();
        for (AttemptSummary attempt : session.attempts()) {
            UserSummary user = users.get(attempt.studentId());
            long violations = violationsByAttempt.getOrDefault(attempt.attemptId(), 0L);
            ProctorPresence presence = attempt.attemptId() == null ? null : presenceByAttempt.get(attempt.attemptId());
            ConnectionStatus connectionStatus = ProctorPresence.statusOf(attempt, presence, session.proctored(), now);
            rows.add(MonitorRow.from(attempt, user, violations, connectionStatus, presence));
        }
        return MonitorResponse.from(session, now, rows);
    }

    /**
     * Nhật ký của một bài làm, luôn xếp mới nhất trước. Kỳ thi của giáo viên khác báo
     * {@code SESSION_NOT_FOUND}; bài làm không thuộc kỳ thi này báo {@code ATTEMPT_NOT_FOUND}.
     */
    @Transactional(readOnly = true)
    PageResponse<AttemptEventResponse> events(Long teacherId, Long sessionId, Long attemptId, Pageable pageable) {
        SessionAttempts session = findOwned(teacherId, sessionId);
        boolean inSession = session.attempts().stream().anyMatch(a -> attemptId.equals(a.attemptId()));
        if (!inSession) {
            throw new BusinessException(ProctoringErrorCode.ATTEMPT_NOT_FOUND);
        }

        Pageable unsorted = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize());
        Page<ProctorEvent> events =
                eventRepository.findByAttemptIdOrderByReceivedAtDescIdDesc(attemptId, unsorted);
        return PageResponse.from(events.map(AttemptEventResponse::from));
    }

    private SessionAttempts findOwned(Long teacherId, Long sessionId) {
        return examinationApi.getSessionAttempts(sessionId, teacherId)
                .orElseThrow(() -> new BusinessException(ProctoringErrorCode.SESSION_NOT_FOUND));
    }

    /** Số vi phạm theo ID bài làm; bài không vi phạm thì không có trong map. */
    private Map<Long, Long> countViolations(Long sessionId) {
        Map<Long, Long> violationsByAttempt = new HashMap<>();
        for (ProctorEventRepository.EventCount count : eventRepository.countBySession(sessionId, VIOLATION_TYPES)) {
            violationsByAttempt.put(count.getAttemptId(), count.getTotal());
        }
        return violationsByAttempt;
    }

    /** Tín hiệu heartbeat gần nhất theo ID bài làm; bài chưa có tín hiệu thì không có trong map. */
    private Map<Long, ProctorPresence> loadPresence(Long sessionId) {
        return presenceRepository.findBySessionId(sessionId).stream()
                .collect(Collectors.toMap(ProctorPresence::getAttemptId, Function.identity()));
    }
}
