package vn.exampractice.examination.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;
import vn.exampractice.examdesign.ExamDesignApi;
import vn.exampractice.examination.event.ExamResultsPublishedEvent;
import vn.exampractice.examination.event.ExamSessionAssignedEvent;
import vn.exampractice.examination.event.ExamSessionCancelledEvent;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Lúc nào {@link ExamSessionService} phát event cho module khác (ADR-0038). */
@ExtendWith(MockitoExtension.class)
class ExamSessionServiceEventTest {

    private static final long TEACHER = 1L;
    private static final long SESSION = 7L;
    private static final Instant START = Instant.now().plus(Duration.ofHours(2));
    private static final Instant END = START.plus(Duration.ofHours(2));

    @Mock
    private ExamSessionRepository repository;

    @Mock
    private AttemptRepository attemptRepository;

    @Mock
    private SessionParticipantRepository participantRepository;

    @Mock
    private ExamDesignApi examDesignApi;

    @Mock
    private AccessCodeGenerator codeGenerator;

    @Mock
    private ConflictRetry retry;

    @Mock
    private WaitingRoomEvents waitingRoomEvents;

    @Mock
    private SessionClassrooms sessionClassrooms;

    @Mock
    private ApplicationEventPublisher events;

    @InjectMocks
    private ExamSessionService service;

    @BeforeEach
    void setUp() {
        ExamSession session = ExamSession.schedule(TEACHER, 5L, "Kiểm tra", START, END, ResultVisibility.HIDDEN,
                false, 10, "ABC234", AccessMode.CLASS, Instant.now());
        ReflectionTestUtils.setField(session, "id", SESSION);
        when(repository.findByIdAndTeacherId(SESSION, TEACHER)).thenReturn(Optional.of(session));
    }

    @Test
    void adding_a_class_announces_only_the_new_one() {
        when(sessionClassrooms.assign(any(), any())).thenReturn(Set.of(3L));

        service.changeClassrooms(TEACHER, SESSION, List.of(2L, 3L));

        verify(events).publishEvent(new ExamSessionAssignedEvent(SESSION, "Kiểm tra", List.of(3L), START, END));
    }

    @Test
    void only_removing_a_class_announces_nothing() {
        when(sessionClassrooms.assign(any(), any())).thenReturn(Set.of());

        service.changeClassrooms(TEACHER, SESSION, List.of(2L));

        verifyNoInteractions(events);
    }

    @Test
    void cancelling_carries_classes_and_participants() {
        when(sessionClassrooms.findBySession(List.of(SESSION)))
                .thenReturn(Map.of(SESSION, List.of(new SessionResponse.AssignedClass(2L, "10A1"))));
        when(participantRepository.findStudentIds(SESSION)).thenReturn(Set.of(8L));

        service.cancel(TEACHER, SESSION);

        verify(events).publishEvent(new ExamSessionCancelledEvent(SESSION, "Kiểm tra", List.of(2L), List.of(8L),
                START, END));
    }

    @Test
    void results_are_announced_only_when_no_longer_hidden() {
        when(attemptRepository.findFinishedStudentIds(SESSION)).thenReturn(List.of(5L));

        service.changeResultVisibility(TEACHER, SESSION, ResultVisibility.HIDDEN);
        verify(events, never()).publishEvent(any());

        service.changeResultVisibility(TEACHER, SESSION, ResultVisibility.SCORE);
        // Đã thấy điểm rồi, mở thêm đáp án thì không báo lại.
        service.changeResultVisibility(TEACHER, SESSION, ResultVisibility.SCORE_AND_ANSWERS);

        verify(events).publishEvent(new ExamResultsPublishedEvent(SESSION, "Kiểm tra", List.of(5L)));
    }
}
