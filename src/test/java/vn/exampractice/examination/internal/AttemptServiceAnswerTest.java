package vn.exampractice.examination.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Unit test cho {@link AttemptService#saveAnswer}: đáp án phải đúng loại câu (ADR-0025). */
@ExtendWith(MockitoExtension.class)
class AttemptServiceAnswerTest {

    private static final long SESSION = 7L;
    private static final long STUDENT = 9L;
    private static final long ATTEMPT = 20L;
    private static final long CHOICE_QUESTION = 1L;
    private static final long SHORT_QUESTION = 2L;
    private static final long MULTIPLE_QUESTION = 3L;
    private static final long TRUE_FALSE_QUESTION = 4L;

    @Mock
    private AttemptRepository attemptRepository;

    @Mock
    private ExamSessionRepository sessionRepository;

    @Mock
    private SessionParticipantRepository participantRepository;

    @Mock
    private ConflictRetry retry;

    @Mock
    private ApplicationEventPublisher events;

    @InjectMocks
    private AttemptService service;

    private Attempt attempt;

    @BeforeEach
    void setUp() {
        Instant now = Instant.now();
        attempt = Attempt.start(SESSION, STUDENT, 1, 30, now.plus(Duration.ofHours(1)), now);
        doAnswer(invocation -> {
            invocation.<Runnable>getArgument(0).run();
            return null;
        }).when(retry).run(any(Runnable.class));
        when(attemptRepository.findForWrite(ATTEMPT, STUDENT)).thenReturn(Optional.of(attempt));

        ExamSession session = mock(ExamSession.class);
        SessionQuestion choice = question(false, 2);
        SessionQuestion shortAnswer = question(true, 0);
        SessionQuestion multiple = new SessionQuestion(new ExamSession.SnapshotQuestion(3, 30L,
                QuestionType.MULTIPLE_CHOICE, "Câu 3", List.of("A", "B", "C"), null, null, null, null, List.of(0, 2)));
        lenient().when(session.question(CHOICE_QUESTION)).thenReturn(Optional.of(choice));
        lenient().when(session.question(SHORT_QUESTION)).thenReturn(Optional.of(shortAnswer));
        lenient().when(session.question(MULTIPLE_QUESTION)).thenReturn(Optional.of(multiple));
        SessionQuestion trueFalse = new SessionQuestion(new ExamSession.SnapshotQuestion(4, 40L,
                QuestionType.TRUE_FALSE, "Câu 4", List.of("a", "b", "c", "d"), null, null, null, null, null,
                List.of(true, false, true, true), 4));
        lenient().when(session.question(TRUE_FALSE_QUESTION)).thenReturn(Optional.of(trueFalse));
        when(sessionRepository.findById(SESSION)).thenReturn(Optional.of(session));
    }

    @Test
    void saves_text_for_short_answer_question() {
        service.saveAnswer(STUDENT, ATTEMPT, SHORT_QUESTION, new AnswerRequest(null, "  Hà Nội "));

        assertThat(attempt.answerTo(SHORT_QUESTION)).hasValueSatisfying(answer -> {
            assertThat(answer.getTextAnswer()).isEqualTo("Hà Nội");
            assertThat(answer.getSelectedOption()).isNull();
        });
    }

    @Test
    void blank_text_clears_the_answer() {
        service.saveAnswer(STUDENT, ATTEMPT, SHORT_QUESTION, new AnswerRequest(null, "Hà Nội"));
        service.saveAnswer(STUDENT, ATTEMPT, SHORT_QUESTION, new AnswerRequest(null, "   "));

        assertThat(attempt.answerTo(SHORT_QUESTION)).isEmpty();
        assertThat(attempt.answeredCount()).isZero();
    }

    @Test
    void text_for_choice_question_is_rejected() {
        assertThatThrownBy(() -> service.saveAnswer(STUDENT, ATTEMPT, CHOICE_QUESTION, new AnswerRequest(null, "A")))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ExaminationErrorCode.ANSWER_TYPE_MISMATCH));
    }

    @Test
    void option_for_short_answer_question_is_rejected() {
        assertThatThrownBy(() -> service.saveAnswer(STUDENT, ATTEMPT, SHORT_QUESTION, new AnswerRequest(0, null)))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ExaminationErrorCode.ANSWER_TYPE_MISMATCH));
    }

    @Test
    void options_for_multiple_choice_question_are_saved_sorted() {
        service.saveAnswer(STUDENT, ATTEMPT, MULTIPLE_QUESTION, new AnswerRequest(null, null, List.of(2, 0)));

        assertThat(attempt.answerTo(MULTIPLE_QUESTION)).hasValueSatisfying(
                answer -> assertThat(answer.getSelectedOptions()).containsExactly(0, 2));
    }

    @Test
    void empty_options_clear_the_multiple_choice_answer() {
        service.saveAnswer(STUDENT, ATTEMPT, MULTIPLE_QUESTION, new AnswerRequest(null, null, List.of(1)));
        service.saveAnswer(STUDENT, ATTEMPT, MULTIPLE_QUESTION, new AnswerRequest(null, null, List.of()));

        assertThat(attempt.answeredCount()).isZero();
    }

    @Test
    void single_option_for_multiple_choice_question_is_rejected() {
        assertThatThrownBy(() -> service.saveAnswer(STUDENT, ATTEMPT, MULTIPLE_QUESTION, new AnswerRequest(0, null)))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ExaminationErrorCode.ANSWER_TYPE_MISMATCH));
        assertThatThrownBy(() -> service.saveAnswer(STUDENT, ATTEMPT, CHOICE_QUESTION,
                new AnswerRequest(null, null, List.of(0))))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ExaminationErrorCode.ANSWER_TYPE_MISMATCH));
    }

    @Test
    void option_out_of_range_for_multiple_choice_question_is_rejected() {
        assertThatThrownBy(() -> service.saveAnswer(STUDENT, ATTEMPT, MULTIPLE_QUESTION,
                new AnswerRequest(null, null, List.of(0, 3))))
                .isInstanceOf(BusinessException.class);
        assertThat(attempt.answeredCount()).isZero();
    }

    /** ADR-0034: lưu đúng sai từng ý theo thứ tự ý, giữ {@code null} ở ý chưa trả lời. */
    @Test
    void true_false_answer_keeps_unanswered_statements() {
        service.saveAnswer(STUDENT, ATTEMPT, TRUE_FALSE_QUESTION,
                new AnswerRequest(null, null, null, Arrays.asList(true, null, false, true)));

        assertThat(attempt.answerTo(TRUE_FALSE_QUESTION)).hasValueSatisfying(
                answer -> assertThat(answer.getTrueFalse()).containsExactly(true, null, false, true));
        assertThat(attempt.answeredCount()).isEqualTo(1);
    }

    @Test
    void all_null_statements_clear_the_true_false_answer() {
        service.saveAnswer(STUDENT, ATTEMPT, TRUE_FALSE_QUESTION,
                new AnswerRequest(null, null, null, Arrays.asList(true, null, null, null)));
        service.saveAnswer(STUDENT, ATTEMPT, TRUE_FALSE_QUESTION,
                new AnswerRequest(null, null, null, Arrays.asList(null, null, null, null)));

        assertThat(attempt.answeredCount()).isZero();
    }

    @Test
    void true_false_answer_for_another_type_is_rejected() {
        assertThatThrownBy(() -> service.saveAnswer(STUDENT, ATTEMPT, CHOICE_QUESTION,
                new AnswerRequest(null, null, null, List.of(true, true, true, true))))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ExaminationErrorCode.ANSWER_TYPE_MISMATCH));
        assertThatThrownBy(() -> service.saveAnswer(STUDENT, ATTEMPT, TRUE_FALSE_QUESTION, new AnswerRequest(0, null)))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ExaminationErrorCode.ANSWER_TYPE_MISMATCH));
    }

    @Test
    void option_for_choice_question_is_saved() {
        service.saveAnswer(STUDENT, ATTEMPT, CHOICE_QUESTION, new AnswerRequest(1, null));

        assertThat(attempt.answerTo(CHOICE_QUESTION)).hasValueSatisfying(
                answer -> assertThat(answer.getSelectedOption()).isEqualTo(1));
    }

    @Test
    void option_for_shuffled_choice_question_is_stored_as_canonical_index() {
        Instant now = Instant.now();
        Attempt shuffled = Attempt.start(SESSION, STUDENT, 1, 30, now.plus(Duration.ofHours(1)), now, null, 2026L);
        when(attemptRepository.findForWrite(ATTEMPT, STUDENT)).thenReturn(Optional.of(shuffled));

        ExamSession session = mock(ExamSession.class);
        SessionQuestion choice = new SessionQuestion(new ExamSession.SnapshotQuestion(1, 10L,
                QuestionType.SINGLE_CHOICE, "Câu 1", List.of("A", "B", "C", "D"), 0, null, null));
        when(session.question(CHOICE_QUESTION)).thenReturn(Optional.of(choice));
        when(sessionRepository.findById(SESSION)).thenReturn(Optional.of(session));

        int displayOption = 2;
        int expectedCanonical = shuffled.order().toCanonicalOption(choice, displayOption);

        service.saveAnswer(STUDENT, ATTEMPT, CHOICE_QUESTION, new AnswerRequest(displayOption, null));

        assertThat(shuffled.answerTo(CHOICE_QUESTION)).hasValueSatisfying(
                answer -> assertThat(answer.getSelectedOption()).isEqualTo(expectedCanonical));
    }

    private static SessionQuestion question(boolean shortAnswer, int optionCount) {
        SessionQuestion question = mock(SessionQuestion.class);
        lenient().when(question.isShortAnswer()).thenReturn(shortAnswer);
        lenient().when(question.getType())
                .thenReturn(shortAnswer ? QuestionType.SHORT_ANSWER : QuestionType.SINGLE_CHOICE);
        lenient().when(question.getOptions()).thenReturn(List.of("A", "B", "C").subList(0, optionCount));
        return question;
    }
}
