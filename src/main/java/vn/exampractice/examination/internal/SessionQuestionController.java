package vn.exampractice.examination.internal;

import java.util.List;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.exampractice.shared.security.AuthenticatedUser;

/**
 * Bản chụp đề của kỳ thi cho giáo viên: xem câu kèm đáp án, sửa đáp án, hủy câu (ADR-0027). Như
 * {@link ExamSessionController}, tự giới hạn TEACHER bằng {@code @PreAuthorize}.
 */
@RestController
@RequestMapping("/api/exam/sessions/{sessionId}/questions")
@PreAuthorize("hasRole('TEACHER')")
class SessionQuestionController {

    private final SessionQuestionService service;

    SessionQuestionController(SessionQuestionService service) {
        this.service = service;
    }

    @GetMapping
    List<SessionQuestionResponse> list(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long sessionId) {
        return service.questions(user.id(), sessionId);
    }

    /** Sửa đáp án đúng rồi chấm lại mọi bài đã kết thúc. */
    @PutMapping("/{questionId}/answer-key")
    AdjustmentResponse changeAnswerKey(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long sessionId,
                                       @PathVariable Long questionId, @Valid @RequestBody AnswerKeyRequest request) {
        return service.changeAnswerKey(user.id(), sessionId, questionId, request);
    }

    /** Hủy câu (tính đúng cho mọi bài) hoặc bỏ hủy, rồi chấm lại mọi bài đã kết thúc. */
    @PutMapping("/{questionId}/voided")
    AdjustmentResponse changeVoided(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long sessionId,
                                    @PathVariable Long questionId, @Valid @RequestBody VoidedRequest request) {
        return service.changeVoided(user.id(), sessionId, questionId, request.voided());
    }

    /** Bổ sung, sửa hoặc xóa lời giải của câu trong kỳ thi (không chấm lại điểm). */
    @PutMapping("/{questionId}/explanation")
    SessionQuestionResponse changeExplanation(@AuthenticationPrincipal AuthenticatedUser user,
                                              @PathVariable Long sessionId, @PathVariable Long questionId,
                                              @Valid @RequestBody ExplanationRequest request) {
        return service.changeExplanation(user.id(), sessionId, questionId, request.explanation());
    }
}
