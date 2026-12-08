package vn.exampractice.examination.internal;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Supplier;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.function.Executable;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.error.CommonErrorCode;
import vn.exampractice.shared.error.ErrorCode;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Unit test cho {@link SessionQuestionService}: sửa đáp án, hủy câu và chấm lại (ADR-0027). */
@ExtendWith(MockitoExtension.class)
class SessionQuestionServiceTest {

    private static final long TEACHER = 1L;
    private static final long SESSION = 7L;
    private static final long QUESTION = 3L;
    private static final Instant NOW = Instant.parse("2026-12-04T08:00:00Z");

    @Mock
    private ExamSessionRepository sessionRepository;

    @Mock
    private AttemptRepository attemptRepository;

    @Mock
    private ConflictRetry retry;

    @InjectMocks
    private SessionQuestionService service;

    /** Câu trắc nghiệm thật (A, B, C), đáp án đúng ban đầu là A. */
    private SessionQuestion question;

    @BeforeEach
    void setUp() {
        ExamSession real = ExamSession.schedule(TEACHER, 5L, "Kiểm tra", NOW.plus(Duration.ofHours(1)),
                NOW.plus(Duration.ofHours(3)), ResultVisibility.SCORE, false, 10, "ABC123", NOW);
        real.open(List.of(new ExamSession.SnapshotQuestion(1, 9L, QuestionType.SINGLE_CHOICE, "Câu 1",
                List.of("A", "B", "C"), 0, null, null)), 45, NOW);
        question = real.getQuestions().getFirst();

        ExamSession session = mock(ExamSession.class);
        lenient().when(session.adjustableQuestion(QUESTION)).thenReturn(question);
        // Cách chấm đọc đáp án hiện tại của câu, như ExamSession#grading đọc bản chụp đề.
        lenient().when(session.grading()).thenAnswer(invocation -> new Grading(Map.of(QUESTION, question.answerKey()), 10));
        lenient().when(sessionRepository.findByIdAndTeacherId(SESSION, TEACHER)).thenReturn(Optional.of(session));
        lenient().doAnswer(invocation -> invocation.<Supplier<?>>getArgument(0).get()).when(retry).run(any(Supplier.class));
    }

    @Test
    void changing_correct_option_regrades_finished_attempts() {
        Attempt chosenB = finishedAttempt(1);
        Attempt chosenA = finishedAttempt(0);
        when(attemptRepository.findFinishedWithAnswers(SESSION)).thenReturn(List.of(chosenB, chosenA));

        AdjustmentResponse response = service.changeAnswerKey(TEACHER, SESSION, QUESTION, new AnswerKeyRequest(1, null));

        assertThat(response.regradedCount()).isEqualTo(2);
        assertThat(response.question().correctOption()).isEqualTo(1);
        assertThat(response.question().adjusted()).isTrue();
        assertThat(response.question().adjustedAt()).isNotNull();
        assertThat(chosenB.getScore()).isEqualByComparingTo(new BigDecimal("10.00"));
        assertThat(chosenA.getScore()).isEqualByComparingTo(new BigDecimal("0.00"));
    }

    @Test
    void voiding_counts_the_question_correct_for_every_attempt() {
        Attempt blank = finishedAttempt(null);
        when(attemptRepository.findFinishedWithAnswers(SESSION)).thenReturn(List.of(blank));

        AdjustmentResponse response = service.changeVoided(TEACHER, SESSION, QUESTION, true);

        assertThat(response.question().voided()).isTrue();
        assertThat(blank.getCorrectCount()).isEqualTo(1);
        assertThat(blank.getScore()).isEqualByComparingTo(new BigDecimal("10.00"));
    }

    @Test
    void answer_key_of_the_wrong_kind_is_rejected_before_regrading() {
        expect(ExaminationErrorCode.ANSWER_TYPE_MISMATCH,
                () -> service.changeAnswerKey(TEACHER, SESSION, QUESTION, new AnswerKeyRequest(null, List.of("A"))));
        expect(CommonErrorCode.MALFORMED_REQUEST,
                () -> service.changeAnswerKey(TEACHER, SESSION, QUESTION, new AnswerKeyRequest(3, null)));

        assertThat(question.getCorrectOption()).isZero();
        verify(attemptRepository, never()).findFinishedWithAnswers(any());
    }

    @Test
    void session_of_another_teacher_is_not_found() {
        expect(ExaminationErrorCode.SESSION_NOT_FOUND, () -> service.changeVoided(2L, SESSION, QUESTION, true));
        expect(ExaminationErrorCode.SESSION_NOT_FOUND, () -> service.changeExplanation(2L, SESSION, QUESTION, "Lời giải"));
    }

    @Test
    void changing_explanation_updates_session_question_without_regrading_or_marking_adjusted() {
        SessionQuestionResponse updated = service.changeExplanation(TEACHER, SESSION, QUESTION, "  Vì A đúng.  ");

        assertThat(updated.explanation()).isEqualTo("Vì A đúng.");
        assertThat(updated.adjusted()).isFalse();
        assertThat(updated.adjustedAt()).isNull();
        verify(attemptRepository, never()).findFinishedWithAnswers(any());

        SessionQuestionResponse cleared = service.changeExplanation(TEACHER, SESSION, QUESTION, "   ");
        assertThat(cleared.explanation()).isNull();
    }

    /** Bài đã nộp, trả lời câu duy nhất bằng {@code selected} ({@code null} là bỏ trống), chấm theo đáp án ban đầu. */
    private Attempt finishedAttempt(Integer selected) {
        Attempt attempt = Attempt.start(SESSION, 20L, 1, 45, NOW.plus(Duration.ofHours(3)), NOW);
        if (selected != null) {
            attempt.saveAnswer(QUESTION, selected, NOW);
        }
        attempt.submit(new Grading(Map.of(QUESTION, question.answerKey()), 10), NOW.plusSeconds(60));
        return attempt;
    }

    private static void expect(ErrorCode code, Executable action) {
        assertThatThrownBy(action::execute)
                .isInstanceOf(BusinessException.class)
                .satisfies(e -> assertThat(((BusinessException) e).getErrorCode()).isEqualTo(code));
    }
}
