package vn.exampractice.examination.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.security.JoinAttemptLimiter;
import vn.exampractice.shared.web.PageResponse;

/**
 * Phía học sinh của kỳ thi: nhập mã để tham gia, và quay lại phòng chờ qua danh sách đã tham gia
 * (ADR-0010).
 *
 * <p>Mọi hàm nhận {@code studentId} của người gọi (ADR-0015). Học sinh chỉ thấy kỳ thi mình đã có tên
 * trong {@link SessionParticipant}; kỳ thi khác báo {@code SESSION_NOT_FOUND}.
 */
@Service
class StudentSessionService {

    /** Thứ tự mặc định của "Kỳ thi của tôi": giờ bắt đầu muộn nhất trước. */
    private static final Sort LATEST_START_FIRST = Sort.by(Sort.Order.desc("startAt"), Sort.Order.desc("id"));

    /** Thứ tự mặc định của tab "Sắp tới": giờ bắt đầu sớm nhất trước. */
    private static final Sort EARLIEST_START_FIRST = Sort.by(Sort.Order.asc("startAt"), Sort.Order.asc("id"));

    private final ExamSessionRepository sessionRepository;
    private final SessionParticipantRepository participantRepository;
    private final AttemptRepository attemptRepository;
    private final JoinFailureRepository failureRepository;
    private final JoinFailureRecorder failureRecorder;
    private final WaitingRoomEvents waitingRoomEvents;

    StudentSessionService(ExamSessionRepository sessionRepository,
                          SessionParticipantRepository participantRepository,
                          AttemptRepository attemptRepository,
                          JoinFailureRepository failureRepository,
                          JoinFailureRecorder failureRecorder,
                          WaitingRoomEvents waitingRoomEvents) {
        this.sessionRepository = sessionRepository;
        this.participantRepository = participantRepository;
        this.attemptRepository = attemptRepository;
        this.failureRepository = failureRepository;
        this.failureRecorder = failureRecorder;
        this.waitingRoomEvents = waitingRoomEvents;
    }

    /**
     * Nhập mã để vào phòng chờ.
     *
     * <ol>
     *   <li>Đang bị tạm chặn vì sai quá nhiều thì báo {@code ACCESS_CODE_ATTEMPTS_EXCEEDED} (429), không
     *       kiểm tra mã.</li>
     *   <li>Đã có tên trong kỳ thi của mã này thì trả lại kỳ thi, kể cả khi giáo viên đã khóa tham
     *       gia: nhập lại mã không bao giờ làm mất chỗ.</li>
     *   <li>Kỳ thi còn nhận tham gia thì thêm tên vào danh sách.</li>
     *   <li>Kỳ thi đã kết thúc hoặc đã khóa tham gia: báo {@code INVALID_ACCESS_CODE}, <b>không</b>
     *       tính là một lần sai, vì mã đúng; học sinh đến muộn bấm thử nhiều lần không bị chặn.</li>
     *   <li>Mã không khớp kỳ thi nào: ghi một lần sai rồi báo {@code INVALID_ACCESS_CODE}. Thông báo
     *       giống hệt trường hợp trên.</li>
     * </ol>
     */
    @Transactional
    MySessionResponse join(Long studentId, String rawCode) {
        Instant now = Instant.now();
        requireNotBlocked(studentId, now);

        Optional<ExamSession> found = sessionRepository.findByAccessCode(normalize(rawCode));
        if (found.isEmpty()) {
            failureRecorder.record(studentId, now);
            throw new BusinessException(ExaminationErrorCode.INVALID_ACCESS_CODE);
        }
        ExamSession session = found.get();
        if (participantRepository.existsBySessionIdAndStudentId(session.getId(), studentId)) {
            return withAttempt(session, studentId);
        }
        if (!session.acceptsJoin()) {
            throw new BusinessException(ExaminationErrorCode.INVALID_ACCESS_CODE);
        }
        participantRepository.save(SessionParticipant.join(session.getId(), studentId, now));
        return MySessionResponse.from(session, null);
    }

    /**
     * Các kỳ thi đã tham gia, kèm bài làm của học sinh trong từng kỳ thi, để quay lại phòng chờ, làm
     * tiếp hoặc xem điểm mà không nhập lại mã. Bài làm của cả trang lấy bằng một truy vấn.
     *
     * @param scope tab cần lấy; {@code null} là mọi kỳ thi. Tab "Sắp tới" mặc định giờ bắt đầu sớm
     *              nhất trước (việc gần nhất lên đầu), còn lại mặc định giờ bắt đầu muộn nhất trước
     */
    @Transactional(readOnly = true)
    PageResponse<MySessionResponse> mySessions(Long studentId, MySessionScope scope, Pageable pageable) {
        Sort defaultSort = scope == MySessionScope.UPCOMING ? EARLIEST_START_FIRST : LATEST_START_FIRST;
        Pageable sorted = pageable.getSort().isSorted()
                ? pageable
                : PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), defaultSort);
        Page<ExamSession> page;
        if (scope == MySessionScope.UPCOMING) {
            page = sessionRepository.findUpcomingJoinedBy(studentId, sorted);
        } else if (scope == MySessionScope.PAST) {
            page = sessionRepository.findPastJoinedBy(studentId, sorted);
        } else {
            page = sessionRepository.findJoinedBy(studentId, sorted);
        }
        Map<Long, StudentAttempts> attempts = page.isEmpty() ? Map.of()
                : StudentAttempts.bySession(attemptRepository.findByStudentIdAndSessionIdIn(studentId,
                        page.getContent().stream().map(ExamSession::getId).toList()));
        return PageResponse.from(page.map(session -> MySessionResponse.from(session, attempts.get(session.getId()))));
    }

    /**
     * Mở stream SSE của phòng chờ (ADR-0024): báo {@code exam_opened} hoặc {@code exam_cancelled} khi kỳ thi
     * rời trạng thái chờ mở. Đăng ký kết nối <b>trước</b> rồi mới đọc trạng thái: kỳ thi mở trong lúc này thì
     * hoặc đọc thấy đã mở, hoặc sự kiện gửi sau commit tới được kết nối vừa đăng ký. Kỳ thi đã không còn chờ
     * mở thì gửi ngay sự kiện tương ứng rồi đóng stream.
     */
    @Transactional(readOnly = true)
    SseEmitter waitingRoomEvents(Long studentId, Long sessionId) {
        if (!participantRepository.existsBySessionIdAndStudentId(sessionId, studentId)) {
            throw new BusinessException(ExaminationErrorCode.SESSION_NOT_FOUND);
        }
        SseEmitter emitter = new SseEmitter(WaitingRoomEvents.TIMEOUT.toMillis());
        waitingRoomEvents.register(sessionId, emitter);
        SessionStatus status = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new BusinessException(ExaminationErrorCode.SESSION_NOT_FOUND))
                .getStatus();
        WaitingRoomEvents.Event current = WaitingRoomEvents.Event.of(status);
        if (current != null) {
            waitingRoomEvents.sendAndComplete(emitter, current);
        }
        return emitter;
    }

    /** Phòng chờ của một kỳ thi; chưa tham gia thì coi như không có. */
    @Transactional(readOnly = true)
    MySessionResponse mySession(Long studentId, Long sessionId) {
        if (!participantRepository.existsBySessionIdAndStudentId(sessionId, studentId)) {
            throw new BusinessException(ExaminationErrorCode.SESSION_NOT_FOUND);
        }
        return sessionRepository.findById(sessionId)
                .map(session -> withAttempt(session, studentId))
                .orElseThrow(() -> new BusinessException(ExaminationErrorCode.SESSION_NOT_FOUND));
    }

    /** Các lần làm của học sinh trong kỳ thi, lần đầu trước, để xem tiến bộ (ADR-0026). */
    @Transactional(readOnly = true)
    List<AttemptListItem> myAttempts(Long studentId, Long sessionId) {
        if (!participantRepository.existsBySessionIdAndStudentId(sessionId, studentId)) {
            throw new BusinessException(ExaminationErrorCode.SESSION_NOT_FOUND);
        }
        ExamSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new BusinessException(ExaminationErrorCode.SESSION_NOT_FOUND));
        return attemptRepository.findBySessionIdAndStudentIdOrderByAttemptNumberAsc(sessionId, studentId).stream()
                .map(attempt -> AttemptListItem.forStudent(attempt, session))
                .toList();
    }

    private MySessionResponse withAttempt(ExamSession session, Long studentId) {
        List<Attempt> attempts =
                attemptRepository.findBySessionIdAndStudentIdOrderByAttemptNumberAsc(session.getId(), studentId);
        return MySessionResponse.from(session, attempts.isEmpty() ? null : StudentAttempts.of(attempts));
    }

    private void requireNotBlocked(Long studentId, Instant now) {
        List<Instant> recent = failureRepository
                .findTop5ByStudentIdAndFailedAtAfterOrderByFailedAtDesc(studentId, now.minus(JoinAttemptLimiter.LOOKBACK))
                .stream().map(JoinFailure::getFailedAt).toList();
        JoinAttemptLimiter.blockedUntil(recent, now).ifPresent(until -> {
            long minutes = Math.max(1, (Duration.between(now, until).toSeconds() + 59) / 60);
            throw new BusinessException(ExaminationErrorCode.ACCESS_CODE_ATTEMPTS_EXCEEDED,
                    "Nhập sai mã quá nhiều lần, thử lại sau khoảng " + minutes + " phút");
        });
    }

    private static String normalize(String code) {
        return code.trim().toUpperCase(Locale.ROOT);
    }
}
