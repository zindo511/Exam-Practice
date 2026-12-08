package vn.exampractice.examination.internal;

import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.identity.IdentityApi;
import vn.exampractice.identity.dto.UserSummary;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.web.PageResponse;

/**
 * Admin xem kỳ thi của mọi giáo viên, chỉ đọc (ADR-0030): không mở, đóng hay hủy. Tên giáo viên lấy qua
 * {@link IdentityApi}; số học sinh tham gia và đã xong đếm bằng hai truy vấn cho cả trang (README 6.8).
 */
@Service
@Transactional(readOnly = true)
class AdminSessionService {

    /** Như danh sách của giáo viên: giờ bắt đầu muộn nhất trước. */
    private static final Sort LATEST_START_FIRST = Sort.by(Sort.Order.desc("startAt"), Sort.Order.desc("id"));

    private final ExamSessionRepository repository;
    private final SessionParticipantRepository participantRepository;
    private final AttemptRepository attemptRepository;
    private final IdentityApi identityApi;

    AdminSessionService(ExamSessionRepository repository, SessionParticipantRepository participantRepository,
                        AttemptRepository attemptRepository, IdentityApi identityApi) {
        this.repository = repository;
        this.participantRepository = participantRepository;
        this.attemptRepository = attemptRepository;
        this.identityApi = identityApi;
    }

    /** {@code teacherId}, {@code status} lọc; {@code keyword} tìm theo tên hoặc mã tham gia. */
    PageResponse<AdminSessionResponse> list(Long teacherId, SessionStatus status, String keyword,
                                            Pageable pageable) {
        Pageable sorted = pageable.getSort().isSorted()
                ? pageable
                : PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), LATEST_START_FIRST);
        String pattern = keyword == null || keyword.isBlank()
                ? "%"
                : "%" + keyword.trim().toLowerCase(Locale.ROOT) + "%";
        Page<ExamSession> page = repository.searchAll(teacherId, status, pattern, sorted);
        return PageResponse.from(page.map(responder(page.getContent())));
    }

    AdminSessionResponse get(Long sessionId) {
        ExamSession session = repository.findById(sessionId)
                .orElseThrow(() -> new BusinessException(ExaminationErrorCode.SESSION_NOT_FOUND));
        return responder(List.of(session)).apply(session);
    }

    SessionStatsResponse stats() {
        return new SessionStatsResponse(
                repository.countByStatus(SessionStatus.SCHEDULED),
                repository.countByStatus(SessionStatus.OPEN),
                repository.countByStatus(SessionStatus.CLOSED),
                repository.countByStatus(SessionStatus.CANCELLED));
    }

    private Function<ExamSession, AdminSessionResponse> responder(Collection<ExamSession> sessions) {
        if (sessions.isEmpty()) {
            return s -> AdminSessionResponse.from(s, null, 0, 0);
        }
        List<Long> sessionIds = sessions.stream().map(ExamSession::getId).toList();
        Map<Long, Long> participants = toMap(participantRepository.countBySessionIds(sessionIds));
        Map<Long, Long> finished = toMap(attemptRepository.countFinishedBySessionIds(sessionIds));
        Map<Long, UserSummary> teachers = identityApi.findUsers(
                sessions.stream().map(ExamSession::getTeacherId).distinct().toList());
        return s -> {
            UserSummary teacher = teachers.get(s.getTeacherId());
            return AdminSessionResponse.from(s, teacher == null ? null : teacher.fullName(),
                    participants.getOrDefault(s.getId(), 0L), finished.getOrDefault(s.getId(), 0L));
        };
    }

    private static Map<Long, Long> toMap(List<SessionParticipantRepository.SessionCount> counts) {
        Map<Long, Long> result = new HashMap<>();
        counts.forEach(count -> result.put(count.getSessionId(), count.getTotal()));
        return result;
    }
}
