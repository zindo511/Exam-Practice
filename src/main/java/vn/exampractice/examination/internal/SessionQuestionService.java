package vn.exampractice.examination.internal;

import java.time.Instant;
import java.util.List;
import java.util.function.BiConsumer;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.error.CommonErrorCode;

/**
 * Bản chụp đề của kỳ thi phía giáo viên: xem các câu kèm đáp án, sửa đáp án và hủy câu rồi chấm lại
 * (ADR-0027). Kỳ thi của người khác báo {@code SESSION_NOT_FOUND}, giống {@link ExamSessionService}.
 *
 * <p>Chỉ sửa bản chụp đề của kỳ thi; câu gốc trong ngân hàng do giao diện sửa riêng qua API của examdesign,
 * vì examination không ghi vào examdesign (ADR-0003, ADR-0004).
 */
@Service
class SessionQuestionService {

    private static final Logger log = LoggerFactory.getLogger(SessionQuestionService.class);

    private final ExamSessionRepository sessionRepository;
    private final AttemptRepository attemptRepository;
    private final ConflictRetry retry;

    SessionQuestionService(ExamSessionRepository sessionRepository, AttemptRepository attemptRepository,
                           ConflictRetry retry) {
        this.sessionRepository = sessionRepository;
        this.attemptRepository = attemptRepository;
        this.retry = retry;
    }

    /** Các câu của kỳ thi theo thứ tự; rỗng nếu kỳ thi chưa mở (chưa có bản chụp đề). */
    @Transactional(readOnly = true)
    List<SessionQuestionResponse> questions(Long teacherId, Long sessionId) {
        return findOwned(teacherId, sessionId).getQuestions().stream()
                .map(SessionQuestionResponse::from)
                .toList();
    }

    /** Đổi đáp án đúng; gửi đáp án khác loại câu báo {@code ANSWER_TYPE_MISMATCH}. */
    AdjustmentResponse changeAnswerKey(Long teacherId, Long sessionId, Long questionId, AnswerKeyRequest request) {
        return adjust(teacherId, sessionId, questionId, (question, now) -> {
            if (question.getType() != request.kind()) {
                throw new BusinessException(ExaminationErrorCode.ANSWER_TYPE_MISMATCH);
            }
            if (request.kind() == QuestionType.SHORT_ANSWER) {
                question.changeAcceptedAnswers(request.acceptedAnswers(), now);
                return;
            }
            if (request.kind() == QuestionType.TRUE_FALSE) {
                question.changeCorrectFlags(request.correctFlags(), now);
                return;
            }
            if (request.kind() == QuestionType.MULTIPLE_CHOICE) {
                if (request.correctOptions().stream().anyMatch(option -> option >= question.getOptions().size())) {
                    throw new BusinessException(CommonErrorCode.MALFORMED_REQUEST,
                            "Câu hỏi chỉ có " + question.getOptions().size() + " lựa chọn");
                }
                question.changeCorrectOptions(request.correctOptions(), now);
                return;
            }
            if (request.correctOption() >= question.getOptions().size()) {
                throw new BusinessException(CommonErrorCode.MALFORMED_REQUEST,
                        "Câu hỏi chỉ có " + question.getOptions().size() + " lựa chọn");
            }
            question.changeCorrectOption(request.correctOption(), now);
        });
    }

    /** Hủy câu (tính đúng cho mọi bài) hoặc bỏ hủy. */
    AdjustmentResponse changeVoided(Long teacherId, Long sessionId, Long questionId, boolean voided) {
        return adjust(teacherId, sessionId, questionId, (question, now) -> question.changeVoided(voided, now));
    }

    /**
     * Bổ sung, sửa hoặc xóa lời giải của một câu trong kỳ thi đã mở/đóng. Không đổi điểm nên không chấm lại bài
     * và không ghi {@code adjustedAt}.
     */
    @Transactional
    SessionQuestionResponse changeExplanation(Long teacherId, Long sessionId, Long questionId, String explanation) {
        ExamSession session = findOwned(teacherId, sessionId);
        SessionQuestion question = session.adjustableQuestion(questionId);
        question.changeExplanation(explanation);
        log.info("Cập nhật lời giải câu {} của kỳ thi {}", questionId, sessionId);
        return SessionQuestionResponse.from(question);
    }

    /**
     * Đổi câu rồi chấm lại mọi bài đã kết thúc trong cùng transaction. Bài đang làm không động tới: lúc kết
     * thúc, bài tự chấm theo bản chụp đề mới. Chạy qua {@link ConflictRetry} vì có thể đụng bài đang được ghi
     * (ADR-0017).
     */
    private AdjustmentResponse adjust(Long teacherId, Long sessionId, Long questionId,
                                      BiConsumer<SessionQuestion, Instant> change) {
        return retry.run(() -> {
            ExamSession session = findOwned(teacherId, sessionId);
            SessionQuestion question = session.adjustableQuestion(questionId);
            Grading.AnswerKey before = question.answerKey();
            change.accept(question, Instant.now());

            Grading grading = session.grading();
            List<Attempt> finished = attemptRepository.findFinishedWithAnswers(sessionId);
            finished.forEach(attempt -> attempt.regrade(grading));
            log.info("Điều chỉnh câu {} của kỳ thi {}: {} -> {}, chấm lại {} bài",
                    questionId, sessionId, before, question.answerKey(), finished.size());
            return new AdjustmentResponse(SessionQuestionResponse.from(question), finished.size());
        });
    }

    private ExamSession findOwned(Long teacherId, Long sessionId) {
        return sessionRepository.findByIdAndTeacherId(sessionId, teacherId)
                .orElseThrow(() -> new BusinessException(ExaminationErrorCode.SESSION_NOT_FOUND));
    }
}
