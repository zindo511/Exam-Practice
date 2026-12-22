package vn.exampractice.examination.internal;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.examination.event.AttemptFinishedEvent;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.error.CommonErrorCode;

/**
 * Học sinh làm bài: bắt đầu, xem lại, lưu đáp án, nộp (state-machines.md mục 2); và job chốt bài hết giờ.
 *
 * <p>Mọi hàm nhận {@code studentId} của người gọi (ADR-0015); bài làm của người khác báo
 * {@code ATTEMPT_NOT_FOUND}. Luật trạng thái và hạn chót nằm trong {@link Attempt}.
 *
 * <p>Các thao tác ghi chạy qua {@link ConflictRetry} thay vì {@code @Transactional}, để tự thử lại khi
 * đụng thao tác ghi song song (ADR-0017). Mỗi lần thử tải lại dữ liệu và kiểm tra lại luật.
 */
@Service
class AttemptService {

    private static final SecureRandom SEED_RANDOM = new SecureRandom();

    private final AttemptRepository attemptRepository;
    private final ExamSessionRepository sessionRepository;
    private final SessionParticipantRepository participantRepository;
    private final ConflictRetry retry;
    private final ApplicationEventPublisher events;

    AttemptService(AttemptRepository attemptRepository, ExamSessionRepository sessionRepository,
                   SessionParticipantRepository participantRepository, ConflictRetry retry,
                   ApplicationEventPublisher events) {
        this.attemptRepository = attemptRepository;
        this.sessionRepository = sessionRepository;
        this.participantRepository = participantRepository;
        this.retry = retry;
        this.events = events;
    }

    /**
     * Bắt đầu một lần làm bài (ADR-0026):
     *
     * <ol>
     *   <li>Phải đã tham gia ({@code NOT_A_PARTICIPANT}).</li>
     *   <li>Lần trước, nếu có, phải đã kết thúc ({@code ATTEMPT_ALREADY_STARTED}).</li>
     *   <li>Kỳ thi đang mở và chưa tới giờ đóng ({@code SESSION_NOT_OPEN}).</li>
     *   <li>Còn lượt theo cài đặt của kỳ thi ({@code ATTEMPT_LIMIT_REACHED}).</li>
     * </ol>
     *
     * <p>Lần mới lấy số thứ tự kế tiếp và thành lần mới nhất. Bấm hai lần cùng lúc: lần thứ hai đụng ràng buộc
     * UNIQUE hoặc version của lần trước, thử lại và nhận {@code ATTEMPT_ALREADY_STARTED}.
     */
    AttemptResponse start(Long studentId, Long sessionId) {
        return retry.run(() -> {
            Instant now = Instant.now();
            if (!participantRepository.existsBySessionIdAndStudentId(sessionId, studentId)) {
                throw new BusinessException(ExaminationErrorCode.NOT_A_PARTICIPANT);
            }
            Optional<Attempt> previous = attemptRepository.findBySessionIdAndStudentIdAndLatestTrue(sessionId, studentId);
            if (previous.isPresent() && previous.get().getStatus() == AttemptStatus.IN_PROGRESS) {
                throw new BusinessException(ExaminationErrorCode.ATTEMPT_ALREADY_STARTED);
            }
            ExamSession session = sessionRepository.findById(sessionId)
                    .orElseThrow(() -> new BusinessException(ExaminationErrorCode.NOT_A_PARTICIPANT));
            session.ensureAcceptsAttempts(now);
            int used = previous.map(Attempt::getAttemptNumber).orElse(0);
            if (!session.allowsAnotherAttempt(used)) {
                throw new BusinessException(ExaminationErrorCode.ATTEMPT_LIMIT_REACHED);
            }
            if (previous.isPresent()) {
                previous.get().supersede();
                // Ghi lần trước trước khi thêm lần mới: Hibernate mặc định thêm dòng trước khi sửa dòng, khi đó
                // cả hai lần cùng là lần mới nhất và đụng index uq_exam_attempt_latest.
                attemptRepository.flush();
            }
            Long questionOrderSeed = session.isShuffleQuestions() ? SEED_RANDOM.nextLong() : null;
            Long optionOrderSeed = session.isShuffleOptions() ? SEED_RANDOM.nextLong() : null;
            Attempt attempt = attemptRepository.saveAndFlush(Attempt.start(sessionId, studentId, used + 1,
                    session.getDurationMinutes(), session.getEndAt(), now, questionOrderSeed, optionOrderSeed));
            return AttemptResponse.of(attempt, session, now);
        });
    }

    /** Tải lại bài làm, ví dụ sau khi thoát ra rồi vào lại; đáp án đúng chỉ hiện theo cài đặt của kỳ thi. */
    @Transactional(readOnly = true)
    AttemptResponse get(Long studentId, Long attemptId) {
        Attempt attempt = attemptRepository.findByIdAndStudentId(attemptId, studentId)
                .orElseThrow(() -> new BusinessException(ExaminationErrorCode.ATTEMPT_NOT_FOUND));
        return AttemptResponse.of(attempt, sessionOf(attempt), Instant.now());
    }

    /**
     * Lưu đáp án của một câu: lựa chọn cho câu trắc nghiệm, các lựa chọn cho câu nhiều đáp án (ADR-0033), đúng sai
     * từng ý cho câu đúng sai (ADR-0034), text cho câu trả lời ngắn (ADR-0025); gửi sai loại
     * báo {@code ANSWER_TYPE_MISMATCH}. Kiểm tra bài còn nhận ghi trước, để bài đã hết giờ báo hết giờ chứ
     * không báo lỗi của câu hỏi.
     *
     * @param request đúng một trong {@code selectedOption}, {@code selectedOptions}, {@code trueFalse} và
     *                {@code textAnswer} có giá trị
     */
    void saveAnswer(Long studentId, Long attemptId, Long questionId, AnswerRequest request) {
        retry.run(() -> {
            Instant now = Instant.now();
            Attempt attempt = findForWrite(studentId, attemptId);
            attempt.ensureAcceptingWrites(now);
            SessionQuestion question = sessionOf(attempt).question(questionId)
                    .orElseThrow(() -> new BusinessException(ExaminationErrorCode.SESSION_QUESTION_NOT_FOUND));
            if (question.getType() != request.kind()) {
                throw new BusinessException(ExaminationErrorCode.ANSWER_TYPE_MISMATCH);
            }
            if (request.kind() == QuestionType.SHORT_ANSWER) {
                attempt.saveTextAnswer(questionId, request.textAnswer(), now);
                return;
            }
            if (request.kind() == QuestionType.TRUE_FALSE) {
                // Các ý không bị đảo (ADR-0034) nên vị trí hiển thị cũng là vị trí gốc.
                attempt.saveTrueFalseAnswer(questionId, request.trueFalse(), now);
                return;
            }
            int optionCount = question.getOptions().size();
            if (request.kind() == QuestionType.MULTIPLE_CHOICE) {
                if (request.selectedOptions().stream().anyMatch(option -> option >= optionCount)) {
                    throw new BusinessException(CommonErrorCode.MALFORMED_REQUEST,
                            "Câu hỏi chỉ có " + optionCount + " lựa chọn");
                }
                List<Integer> canonicalOptions = attempt.order().toCanonicalOptions(question, request.selectedOptions());
                attempt.saveMultipleAnswer(questionId, canonicalOptions, optionCount, now);
                return;
            }
            if (request.selectedOption() >= optionCount) {
                throw new BusinessException(CommonErrorCode.MALFORMED_REQUEST,
                        "Câu hỏi chỉ có " + optionCount + " lựa chọn");
            }
            int canonicalOption = attempt.order().toCanonicalOption(question, request.selectedOption());
            attempt.saveAnswer(questionId, canonicalOption, now);
        });
    }

    /** Nộp bài và chấm ngay theo thang điểm của kỳ thi; kết quả trả về tùy cài đặt xem kết quả. */
    AttemptResponse submit(Long studentId, Long attemptId) {
        return retry.run(() -> {
            Instant now = Instant.now();
            Attempt attempt = findForWrite(studentId, attemptId);
            ExamSession session = sessionOf(attempt);
            attempt.submit(session.grading(), now);
            publishFinished(attempt, session);
            return AttemptResponse.of(attempt, session, now);
        });
    }

    /**
     * Job chốt một bài đã quá hạn chót cộng ân hạn: {@code EXPIRED}, chấm từ đáp án đã lưu, ghi nhận
     * kết thúc lúc hạn chót (ADR-0013). Kiểm tra lại trên dữ liệu vừa tải, vì học sinh hoặc giáo viên có
     * thể đã kết thúc bài sau khi job lấy danh sách.
     *
     * <p>Không thử lại khi xung đột: bên kia đã ghi trước thì lượt sau của job tự thấy bài không còn cần chốt.
     *
     * @return {@code true} nếu bài được chốt
     */
    @Transactional
    boolean expireOverdue(Long attemptId, Instant now) {
        Attempt attempt = attemptRepository.findById(attemptId).orElse(null);
        if (attempt == null || !attempt.isOverdue(now)) {
            return false;
        }
        ExamSession session = sessionOf(attempt);
        attempt.expire(session.grading(), attempt.getDeadline());
        publishFinished(attempt, session);
        return true;
    }

    private void publishFinished(Attempt attempt, ExamSession session) {
        events.publishEvent(new AttemptFinishedEvent(attempt.getId(), session.getId(), session.getTitle(),
                session.getTeacherId()));
    }

    private Attempt findForWrite(Long studentId, Long attemptId) {
        return attemptRepository.findForWrite(attemptId, studentId)
                .orElseThrow(() -> new BusinessException(ExaminationErrorCode.ATTEMPT_NOT_FOUND));
    }

    private ExamSession sessionOf(Attempt attempt) {
        return sessionRepository.findById(attempt.getSessionId())
                .orElseThrow(() -> new IllegalStateException("Session of attempt " + attempt.getId() + " is missing"));
    }
}
