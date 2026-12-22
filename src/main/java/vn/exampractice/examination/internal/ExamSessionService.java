package vn.exampractice.examination.internal;

import java.time.Instant;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.examdesign.ExamDesignApi;
import vn.exampractice.examdesign.dto.ExamSnapshot;
import vn.exampractice.examdesign.dto.ExamSummary;
import vn.exampractice.examination.event.AttemptFinishedEvent;
import vn.exampractice.examination.event.ExamResultsPublishedEvent;
import vn.exampractice.examination.event.ExamSessionAssignedEvent;
import vn.exampractice.examination.event.ExamSessionCancelledEvent;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.web.PageResponse;

/**
 * Kỳ thi phía giáo viên: tạo, danh sách, xem, mở, kết thúc, hủy, khóa tham gia.
 *
 * <p>Hàm cho giáo viên nhận {@code teacherId} của người gọi (ADR-0015) và chỉ thao tác trên kỳ thi
 * của người đó; kỳ thi của người khác báo {@code SESSION_NOT_FOUND} (404). Hai hàm {@code ...OnSchedule}
 * dành cho {@link ExaminationJob}, mỗi lần gọi là một transaction cho một kỳ thi. Luật chuyển trạng
 * thái nằm trong {@link ExamSession}.
 *
 * <p>Đề lấy qua {@link ExamDesignApi} (ADR-0004); DTO của examdesign được chuyển sang kiểu của
 * examination ngay tại đây.
 */
@Service
class ExamSessionService {

    /** Thứ tự mặc định khi client không gửi {@code sort}: giờ bắt đầu muộn nhất trước. */
    private static final Sort LATEST_START_FIRST = Sort.by(Sort.Order.desc("startAt"), Sort.Order.desc("id"));

    /** Số lần sinh lại khi mã mới trùng mã đã có; với 2,2 tỷ tổ hợp, trùng 5 lần liên tiếp gần như không xảy ra. */
    private static final int MAX_CODE_ATTEMPTS = 5;

    private static final Logger log = LoggerFactory.getLogger(ExamSessionService.class);

    private final ExamSessionRepository repository;
    private final AttemptRepository attemptRepository;
    private final SessionParticipantRepository participantRepository;
    private final ExamDesignApi examDesignApi;
    private final AccessCodeGenerator codeGenerator;
    private final ConflictRetry retry;
    private final WaitingRoomEvents waitingRoomEvents;
    private final SessionClassrooms sessionClassrooms;
    private final ApplicationEventPublisher events;

    ExamSessionService(ExamSessionRepository repository, AttemptRepository attemptRepository,
                       SessionParticipantRepository participantRepository, ExamDesignApi examDesignApi,
                       AccessCodeGenerator codeGenerator, ConflictRetry retry, WaitingRoomEvents waitingRoomEvents,
                       SessionClassrooms sessionClassrooms, ApplicationEventPublisher events) {
        this.repository = repository;
        this.attemptRepository = attemptRepository;
        this.participantRepository = participantRepository;
        this.examDesignApi = examDesignApi;
        this.codeGenerator = codeGenerator;
        this.retry = retry;
        this.waitingRoomEvents = waitingRoomEvents;
        this.sessionClassrooms = sessionClassrooms;
        this.events = events;
    }

    /** Đề phải dùng được (của giáo viên này, chưa lưu trữ, có câu); tiêu đề kỳ thi sao chép từ đề. */
    @Transactional
    SessionResponse create(Long teacherId, SessionRequest request) {
        ExamSummary exam = examDesignApi.getExamSummary(request.examId(), teacherId)
                .orElseThrow(() -> new BusinessException(ExaminationErrorCode.EXAM_NOT_AVAILABLE));
        ExamSession session = ExamSession.schedule(teacherId, exam.id(), exam.title(), request.startAt(),
                request.endAt(), request.resultVisibility(), request.proctoredOrDefault(), request.maxScoreOrDefault(),
                uniqueCode(), request.accessModeOrDefault(), Instant.now());
        session.changeMaxAttempts(request.maxAttemptsOrDefault());
        session.changeShuffle(request.shuffleQuestionsOrDefault(), request.shuffleOptionsOrDefault());
        repository.save(session);
        if (session.getAccessMode() == AccessMode.CLASS) {
            assignClassrooms(session, request.classroomIds());
        }
        return SessionResponse.from(session, true, 0, 0,
                sessionClassrooms.findBySession(List.of(session.getId())).getOrDefault(session.getId(), List.of()), null);
    }

    /**
     * @param status  lọc theo trạng thái; rỗng thì lấy tất cả
     * @param keyword tìm theo tên hoặc mã tham gia, không phân biệt hoa thường; rỗng hoặc toàn khoảng trắng
     *                thì không lọc
     * @param classroomId chỉ lấy kỳ thi giao cho lớp này, kèm số người của lớp đã vào (ADR-0037); rỗng thì không
     *                lọc. Lớp của giáo viên khác cho danh sách rỗng, vì chỉ lấy kỳ thi của {@code teacherId}
     */
    @Transactional(readOnly = true)
    PageResponse<SessionResponse> list(Long teacherId, SessionStatus status, String keyword, Long classroomId,
                                       Pageable pageable) {
        Pageable sorted = pageable.getSort().isSorted()
                ? pageable
                : PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), LATEST_START_FIRST);
        Page<ExamSession> page;
        boolean searching = keyword != null && !keyword.isBlank();
        String pattern = searching ? "%" + keyword.trim().toLowerCase(Locale.ROOT) + "%" : "%";
        if (classroomId != null) {
            page = repository.searchInClassroom(teacherId, classroomId, status, pattern, sorted);
            return PageResponse.from(page.map(responder(teacherId, page.getContent(),
                    sessionClassrooms.progress(classroomId, page.getContent()))));
        }
        if (searching) {
            page = repository.search(teacherId, status, pattern, sorted);
        } else if (status != null) {
            page = repository.findByTeacherIdAndStatus(teacherId, status, sorted);
        } else {
            page = repository.findByTeacherId(teacherId, sorted);
        }
        return PageResponse.from(page.map(responder(teacherId, page.getContent(), Collections.emptyMap())));
    }

    @Transactional(readOnly = true)
    SessionResponse get(Long teacherId, Long sessionId) {
        return respond(teacherId, findOwned(teacherId, sessionId));
    }

    /**
     * Mở kỳ thi và chụp snapshot đề. Kiểm tra trạng thái trước rồi mới hỏi examdesign, để kỳ thi sai
     * trạng thái báo {@code INVALID_SESSION_STATE} chứ không báo lỗi của đề. Đề đã lưu trữ sau khi
     * lên lịch thì không mở được (state-machines.md mục 3).
     */
    @Transactional
    SessionResponse open(Long teacherId, Long sessionId) {
        ExamSession session = findOwned(teacherId, sessionId);
        Instant now = Instant.now();
        session.ensureCanOpen(now);
        ExamSnapshot snapshot = examDesignApi.getExamSnapshot(session.getExamId(), teacherId)
                .orElseThrow(() -> new BusinessException(ExaminationErrorCode.EXAM_NOT_AVAILABLE));
        session.open(toSnapshotQuestions(snapshot), snapshot.durationMinutes(), now);
        waitingRoomEvents.publishAfterCommit(sessionId, WaitingRoomEvents.Event.EXAM_OPENED);
        return respond(teacherId, session);
    }

    /**
     * Kết thúc sớm kỳ thi đang mở. Mọi bài còn đang làm chuyển sang {@code EXPIRED} và được chấm từ đáp
     * án đã lưu, ghi nhận kết thúc lúc đóng (hoặc hạn chót nếu sớm hơn), state-machines.md mục 1.
     *
     * <p>Chạy qua {@link ConflictRetry} vì có thể đụng học sinh đang lưu đáp án hay nộp bài (ADR-0017).
     */
    SessionResponse close(Long teacherId, Long sessionId) {
        return retry.run(() -> {
            ExamSession session = findOwned(teacherId, sessionId);
            closeAndExpireAttempts(session, Instant.now());
            return respond(teacherId, session);
        });
    }

    /**
     * Job mở một kỳ thi đã tới giờ mở (state-machines.md mục 1). Kiểm tra lại trên dữ liệu vừa tải, vì
     * giáo viên có thể đã mở hoặc hủy sau khi job lấy danh sách.
     *
     * <p>Đề không còn dùng được (bị lưu trữ hoặc bỏ hết câu sau khi lên lịch) thì <b>hủy kỳ thi</b>: không
     * có câu hỏi để chụp, kỳ thi không thể diễn ra. Giáo viên đã thấy cảnh báo {@code examUsable = false}
     * trước giờ mở để kịp sửa đề.
     *
     * @return {@code true} nếu kỳ thi được mở hoặc bị hủy
     */
    @Transactional
    boolean openOnSchedule(Long sessionId, Instant now) {
        ExamSession session = repository.findById(sessionId).orElse(null);
        if (session == null || !session.isDueToOpen(now)) {
            return false;
        }
        Optional<ExamSnapshot> snapshot = examDesignApi.getExamSnapshot(session.getExamId(), session.getTeacherId());
        if (snapshot.isEmpty()) {
            cancelAndPublish(session);
            log.info("Hủy kỳ thi {} vì tới giờ mở mà đề {} không còn dùng được", sessionId, session.getExamId());
            return true;
        }
        session.open(toSnapshotQuestions(snapshot.get()), snapshot.get().durationMinutes(), now);
        waitingRoomEvents.publishAfterCommit(sessionId, WaitingRoomEvents.Event.EXAM_OPENED);
        return true;
    }

    /**
     * Job đóng một kỳ thi đã quá giờ đóng cộng ân hạn. Kỳ thi đang mở thì chốt các bài còn dở như khi
     * giáo viên kết thúc, ghi nhận đóng lúc {@code endAt}. Còn bài được cộng giờ chưa hết ân hạn thì chưa
     * đóng, chờ lượt sau (ADR-0018); khi đó ghi nhận đóng lúc hạn chót muộn nhất.
     *
     * <p>Kỳ thi vẫn {@code SCHEDULED} lúc này nghĩa là job chưa từng tới lượt mở nó trong khoảng giờ thi
     * (ví dụ ứng dụng tắt suốt khoảng đó): kỳ thi không diễn ra nên bị hủy, không chuyển {@code CLOSED}.
     *
     * @return {@code true} nếu kỳ thi được đóng hoặc bị hủy
     */
    @Transactional
    boolean closeOnSchedule(Long sessionId, Instant now) {
        ExamSession session = repository.findById(sessionId).orElse(null);
        if (session == null || !session.isDueToClose(now)) {
            return false;
        }
        if (session.getStatus() == SessionStatus.SCHEDULED) {
            cancelAndPublish(session);
            log.info("Hủy kỳ thi {} vì đã quá giờ đóng mà chưa từng được mở", sessionId);
        } else {
            Instant cutoff = now.minus(Attempt.GRACE);
            if (attemptRepository.existsBySessionIdAndStatusAndDeadlineGreaterThanEqual(
                    sessionId, AttemptStatus.IN_PROGRESS, cutoff)) {
                return false;
            }
            closeAndExpireAttempts(session, closingTime(session));
        }
        return true;
    }

    /**
     * Lúc kỳ thi kết thúc theo lịch: giờ đóng, hoặc hạn chót của bài được cộng giờ muộn nhất nếu muộn hơn
     * (ADR-0018). Bài còn sót lại lúc này đều đã quá hạn chót, nên được chốt đúng lúc hạn chót của nó.
     */
    private Instant closingTime(ExamSession session) {
        return attemptRepository.findLatestDeadline(session.getId())
                .filter(latest -> latest.isAfter(session.getEndAt()))
                .orElse(session.getEndAt());
    }

    /**
     * Đóng kỳ thi đang mở; mọi bài còn đang làm chuyển {@code EXPIRED}, ghi nhận kết thúc lúc đóng hoặc
     * lúc hạn chót nếu sớm hơn. Kỳ thi giao cho lớp thì chụp danh sách lớp trong cùng transaction (ADR-0037).
     */
    private void closeAndExpireAttempts(ExamSession session, Instant closedAt) {
        session.close(closedAt);
        sessionClassrooms.captureRoster(session);
        Grading grading = session.grading();
        for (Attempt attempt : attemptRepository.findBySessionIdAndStatus(session.getId(), AttemptStatus.IN_PROGRESS)) {
            attempt.expire(grading, attempt.getDeadline().isBefore(closedAt) ? attempt.getDeadline() : closedAt);
            events.publishEvent(new AttemptFinishedEvent(attempt.getId(), session.getId(), session.getTitle(),
                    session.getTeacherId()));
        }
    }

    @Transactional
    SessionResponse cancel(Long teacherId, Long sessionId) {
        return change(teacherId, sessionId, this::cancelAndPublish);
    }

    /** Đổi những gì học sinh được xem sau khi bài kết thúc; được đổi ở mọi trạng thái. */
    @Transactional
    SessionResponse changeResultVisibility(Long teacherId, Long sessionId, ResultVisibility visibility) {
        return change(teacherId, sessionId, session -> {
            boolean published = session.getResultVisibility() == ResultVisibility.HIDDEN
                    && visibility != ResultVisibility.HIDDEN;
            session.changeResultVisibility(visibility);
            List<Long> studentIds = published ? attemptRepository.findFinishedStudentIds(sessionId) : List.of();
            if (!studentIds.isEmpty()) {
                events.publishEvent(new ExamResultsPublishedEvent(sessionId, session.getTitle(), studentIds));
            }
        });
    }

    /** Bật hoặc tắt giám sát; được đổi ở mọi trạng thái (ADR-0022). */
    @Transactional
    SessionResponse changeProctored(Long teacherId, Long sessionId, boolean proctored) {
        return change(teacherId, sessionId, session -> session.changeProctored(proctored));
    }

    /** Đổi số lần mỗi học sinh được làm bài; được đổi ở mọi trạng thái (ADR-0026). */
    @Transactional
    SessionResponse changeMaxAttempts(Long teacherId, Long sessionId, int maxAttempts) {
        return change(teacherId, sessionId, session -> session.changeMaxAttempts(maxAttempts));
    }

    /** Bật hoặc tắt đảo câu hỏi và đảo đáp án trắc nghiệm; áp dụng cho các lượt bắt đầu sau đó. */
    @Transactional
    SessionResponse changeShuffle(Long teacherId, Long sessionId, boolean shuffleQuestions, boolean shuffleOptions) {
        return change(teacherId, sessionId, session -> session.changeShuffle(shuffleQuestions, shuffleOptions));
    }

    @Transactional
    SessionResponse lockJoin(Long teacherId, Long sessionId) {
        return change(teacherId, sessionId, ExamSession::lockJoin);
    }

    @Transactional
    SessionResponse unlockJoin(Long teacherId, Long sessionId) {
        return change(teacherId, sessionId, ExamSession::unlockJoin);
    }

    /** Thay danh sách lớp được giao (ADR-0037); học sinh đã vào kỳ thi vẫn giữ chỗ dù lớp bị bỏ ra. */
    @Transactional
    SessionResponse changeClassrooms(Long teacherId, Long sessionId, List<Long> classroomIds) {
        ExamSession session = findOwned(teacherId, sessionId);
        session.ensureCanChangeClasses();
        assignClassrooms(session, classroomIds);
        return respond(teacherId, session);
    }

    private void assignClassrooms(ExamSession session, List<Long> classroomIds) {
        Set<Long> added = sessionClassrooms.assign(session, classroomIds);
        if (!added.isEmpty()) {
            events.publishEvent(new ExamSessionAssignedEvent(session.getId(), session.getTitle(),
                    List.copyOf(added), session.getStartAt(), session.getEndAt()));
        }
    }

    /** Hủy kỳ thi, rồi báo cho phòng chờ và cho module khác sau khi commit. */
    private void cancelAndPublish(ExamSession session) {
        session.cancel();
        Long sessionId = session.getId();
        waitingRoomEvents.publishAfterCommit(sessionId, WaitingRoomEvents.Event.EXAM_CANCELLED);
        List<Long> classroomIds = sessionClassrooms.findBySession(List.of(sessionId))
                .getOrDefault(sessionId, List.of()).stream()
                .map(SessionResponse.AssignedClass::id).toList();
        events.publishEvent(new ExamSessionCancelledEvent(sessionId, session.getTitle(), classroomIds,
                List.copyOf(participantRepository.findStudentIds(sessionId)), session.getStartAt(), session.getEndAt()));
    }

    /** Lấy kỳ thi của giáo viên, áp một thao tác; Hibernate tự ghi thay đổi khi commit. */
    private SessionResponse change(Long teacherId, Long sessionId, Consumer<ExamSession> action) {
        ExamSession session = findOwned(teacherId, sessionId);
        action.accept(session);
        return respond(teacherId, session);
    }

    private SessionResponse respond(Long teacherId, ExamSession session) {
        return responder(teacherId, List.of(session), Collections.emptyMap()).apply(session);
    }

    /**
     * Cách chuyển kỳ thi của một giáo viên sang response. Gom ID của cả danh sách (README 6.8: không N+1):
     * <ul>
     *   <li>hỏi examdesign một lần cho mọi kỳ thi {@code SCHEDULED} xem đề còn dùng được không; các trạng thái
     *       khác không cần hỏi;</li>
     *   <li>đếm số học sinh đã tham gia và đã nộp của mọi kỳ thi bằng hai truy vấn;</li>
     *   <li>lấy các lớp được giao bằng một truy vấn.</li>
     * </ul>
     *
     * @param progress số người đã vào của lớp đang xem, theo ID kỳ thi; rỗng nếu không xem theo lớp
     */
    private Function<ExamSession, SessionResponse> responder(Long teacherId, Collection<ExamSession> sessions,
                                                             Map<Long, SessionResponse.ClassProgress> progress) {
        Set<Long> scheduledExamIds = sessions.stream()
                .filter(s -> s.getStatus() == SessionStatus.SCHEDULED)
                .map(ExamSession::getExamId)
                .collect(Collectors.toSet());
        Set<Long> usable = scheduledExamIds.isEmpty()
                ? Set.of()
                : examDesignApi.findUsableExamIds(scheduledExamIds, teacherId);
        List<Long> sessionIds = sessions.stream().map(ExamSession::getId).toList();
        Map<Long, Long> participants = sessionIds.isEmpty()
                ? Map.of() : toMap(participantRepository.countBySessionIds(sessionIds));
        Map<Long, Long> finished = sessionIds.isEmpty()
                ? Map.of() : toMap(attemptRepository.countFinishedBySessionIds(sessionIds));
        Map<Long, List<SessionResponse.AssignedClass>> classrooms = sessionClassrooms.findBySession(sessionIds);
        return s -> SessionResponse.from(s,
                s.getStatus() == SessionStatus.SCHEDULED ? usable.contains(s.getExamId()) : null,
                participants.getOrDefault(s.getId(), 0L), finished.getOrDefault(s.getId(), 0L),
                classrooms.getOrDefault(s.getId(), List.of()), progress.get(s.getId()));
    }

    private static Map<Long, Long> toMap(List<SessionParticipantRepository.SessionCount> counts) {
        Map<Long, Long> result = new HashMap<>();
        counts.forEach(count -> result.put(count.getSessionId(), count.getTotal()));
        return result;
    }

    private ExamSession findOwned(Long teacherId, Long sessionId) {
        return repository.findByIdAndTeacherId(sessionId, teacherId)
                .orElseThrow(() -> new BusinessException(ExaminationErrorCode.SESSION_NOT_FOUND));
    }

    /**
     * Mã chưa kỳ thi nào dùng. Hai request cùng lúc vẫn có thể sinh trùng giữa lúc kiểm tra và lúc
     * ghi; khi đó ràng buộc UNIQUE trong database chặn lại.
     */
    private String uniqueCode() {
        for (int attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
            String code = codeGenerator.next();
            if (!repository.existsByAccessCode(code)) {
                return code;
            }
        }
        throw new IllegalStateException("Could not generate a unique access code");
    }

    /** Chuyển DTO công khai của examdesign sang kiểu của examination (README 4.3). */
    private static List<ExamSession.SnapshotQuestion> toSnapshotQuestions(ExamSnapshot snapshot) {
        return snapshot.questions().stream()
                .map(q -> new ExamSession.SnapshotQuestion(q.position(), q.sourceQuestionId(),
                        QuestionType.valueOf(q.type().name()), q.content(), q.options(), q.correctOption(),
                        q.acceptedAnswers(), q.imageKey(), q.explanation(), q.correctOptions(), q.correctFlags(),
                        q.weight(), q.topicId(), q.topicName(), q.subjectName(),
                        q.difficulty() == null ? null : Difficulty.valueOf(q.difficulty().name()),
                        q.optionImageKeys()))
                .toList();
    }
}
