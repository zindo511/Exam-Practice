package vn.exampractice.examination.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.function.Supplier;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static vn.exampractice.examination.internal.Grading.AnswerKey.choice;

/** Unit test cho {@link AttemptService#start}: làm bài nhiều lần (ADR-0026). */
@ExtendWith(MockitoExtension.class)
class AttemptServiceStartTest {

    private static final long SESSION = 7L;
    private static final long STUDENT = 9L;
    private static final Instant END = Instant.now().plus(Duration.ofHours(2));
    private static final Grading GRADING = new Grading(Map.of(1L, choice(0)), 10);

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

    private ExamSession session;

    @BeforeEach
    void setUp() {
        doAnswer(invocation -> invocation.<Supplier<?>>getArgument(0).get())
                .when(retry).run(any(Supplier.class));
        when(participantRepository.existsBySessionIdAndStudentId(SESSION, STUDENT)).thenReturn(true);
        session = mock(ExamSession.class);
        lenient().when(session.getDurationMinutes()).thenReturn(30);
        lenient().when(session.getEndAt()).thenReturn(END);
        lenient().when(sessionRepository.findById(SESSION)).thenReturn(Optional.of(session));
        lenient().when(attemptRepository.saveAndFlush(any(Attempt.class))).thenAnswer(i -> i.getArgument(0));
    }

    @Test
    void first_attempt_is_number_one_and_latest() {
        when(attemptRepository.findBySessionIdAndStudentIdAndLatestTrue(SESSION, STUDENT)).thenReturn(Optional.empty());
        when(session.allowsAnotherAttempt(0)).thenReturn(true);

        AttemptResponse response = service.start(STUDENT, SESSION);

        assertThat(response.attemptNumber()).isEqualTo(1);
        verify(attemptRepository, never()).flush();
    }

    @Test
    void shuffle_flags_generate_independent_seeds_on_new_attempt() {
        when(attemptRepository.findBySessionIdAndStudentIdAndLatestTrue(SESSION, STUDENT)).thenReturn(Optional.empty());
        when(session.allowsAnotherAttempt(0)).thenReturn(true);
        when(session.isShuffleQuestions()).thenReturn(true);
        when(session.isShuffleOptions()).thenReturn(false);

        var saved = new java.util.concurrent.atomic.AtomicReference<Attempt>();
        when(attemptRepository.saveAndFlush(any(Attempt.class))).thenAnswer(i -> {
            Attempt a = i.getArgument(0);
            saved.set(a);
            return a;
        });

        service.start(STUDENT, SESSION);

        assertThat(saved.get().getQuestionOrderSeed()).isNotNull();
        assertThat(saved.get().getOptionOrderSeed()).isNull();
    }

    @Test
    void next_attempt_takes_the_next_number_and_supersedes_the_previous_one_first() {
        Attempt previous = finished(1);
        when(attemptRepository.findBySessionIdAndStudentIdAndLatestTrue(SESSION, STUDENT)).thenReturn(Optional.of(previous));
        when(session.allowsAnotherAttempt(1)).thenReturn(true);

        AttemptResponse response = service.start(STUDENT, SESSION);

        assertThat(response.attemptNumber()).isEqualTo(2);
        assertThat(previous.isLatest()).isFalse();
        // Lần trước phải được ghi trước khi thêm lần mới, nếu không hai dòng cùng là lần mới nhất.
        InOrder order = inOrder(attemptRepository);
        order.verify(attemptRepository).flush();
        order.verify(attemptRepository).saveAndFlush(any(Attempt.class));
    }

    @Test
    void attempt_in_progress_must_be_finished_first() {
        Attempt inProgress = Attempt.start(SESSION, STUDENT, 1, 30, END, Instant.now());
        when(attemptRepository.findBySessionIdAndStudentIdAndLatestTrue(SESSION, STUDENT)).thenReturn(Optional.of(inProgress));

        assertThatThrownBy(() -> service.start(STUDENT, SESSION))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ExaminationErrorCode.ATTEMPT_ALREADY_STARTED));
        assertThat(inProgress.isLatest()).isTrue();
    }

    @Test
    void no_more_attempts_when_the_limit_is_used_up() {
        Attempt previous = finished(3);
        when(attemptRepository.findBySessionIdAndStudentIdAndLatestTrue(SESSION, STUDENT)).thenReturn(Optional.of(previous));
        when(session.allowsAnotherAttempt(3)).thenReturn(false);

        assertThatThrownBy(() -> service.start(STUDENT, SESSION))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ExaminationErrorCode.ATTEMPT_LIMIT_REACHED));
        assertThat(previous.isLatest()).isTrue();
        verify(attemptRepository, never()).saveAndFlush(any(Attempt.class));
    }

    @Test
    void closed_session_refuses_a_new_attempt() {
        when(attemptRepository.findBySessionIdAndStudentIdAndLatestTrue(SESSION, STUDENT)).thenReturn(Optional.of(finished(1)));
        doAnswer(invocation -> {
            throw new BusinessException(ExaminationErrorCode.SESSION_NOT_OPEN);
        }).when(session).ensureAcceptsAttempts(any(Instant.class));

        assertThatThrownBy(() -> service.start(STUDENT, SESSION))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ExaminationErrorCode.SESSION_NOT_OPEN));
    }

    private static Attempt finished(int number) {
        Instant start = Instant.now().minus(Duration.ofMinutes(20));
        Attempt attempt = Attempt.start(SESSION, STUDENT, number, 30, END, start);
        attempt.submit(GRADING, start.plusSeconds(60));
        return attempt;
    }
}
