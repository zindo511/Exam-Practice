package vn.exampractice.examination.internal;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Unit test cho stream SSE của phòng chờ ({@link StudentSessionService#waitingRoomEvents}, ADR-0024). */
@ExtendWith(MockitoExtension.class)
class StudentSessionServiceWaitingRoomTest {

    private static final long STUDENT = 11L;
    private static final long SESSION = 7L;

    @Mock
    private ExamSessionRepository sessionRepository;

    @Mock
    private SessionParticipantRepository participantRepository;

    @Mock
    private AttemptRepository attemptRepository;

    @Mock
    private JoinFailureRepository failureRepository;

    @Mock
    private JoinFailureRecorder failureRecorder;

    @Mock
    private WaitingRoomEvents waitingRoomEvents;

    @Mock
    private SessionClassrooms sessionClassrooms;

    @InjectMocks
    private StudentSessionService service;

    @Test
    void student_who_has_not_joined_gets_not_found() {
        when(participantRepository.existsBySessionIdAndStudentId(SESSION, STUDENT)).thenReturn(false);

        assertThatThrownBy(() -> service.waitingRoomEvents(STUDENT, SESSION))
                .isInstanceOf(BusinessException.class)
                .satisfies(e -> assertThat(((BusinessException) e).getErrorCode())
                        .isEqualTo(ExaminationErrorCode.SESSION_NOT_FOUND));
        verifyNoInteractions(waitingRoomEvents);
    }

    @Test
    void scheduled_session_keeps_stream_open_and_waits() {
        ExamSession session = session(SessionStatus.SCHEDULED);
        when(participantRepository.existsBySessionIdAndStudentId(SESSION, STUDENT)).thenReturn(true);
        when(sessionRepository.findById(SESSION)).thenReturn(Optional.of(session));

        SseEmitter emitter = service.waitingRoomEvents(STUDENT, SESSION);

        verify(waitingRoomEvents).register(SESSION, emitter);
        verify(waitingRoomEvents, never()).sendAndComplete(any(), any());
    }

    /** Đăng ký trước rồi mới đọc trạng thái, để kỳ thi mở giữa chừng không bị sót. */
    @Test
    void session_already_open_gets_event_right_away_after_registering() {
        ExamSession session = session(SessionStatus.OPEN);
        when(participantRepository.existsBySessionIdAndStudentId(SESSION, STUDENT)).thenReturn(true);
        when(sessionRepository.findById(SESSION)).thenReturn(Optional.of(session));

        SseEmitter emitter = service.waitingRoomEvents(STUDENT, SESSION);

        InOrder order = inOrder(waitingRoomEvents, sessionRepository);
        order.verify(waitingRoomEvents).register(SESSION, emitter);
        order.verify(sessionRepository).findById(SESSION);
        order.verify(waitingRoomEvents).sendAndComplete(emitter, WaitingRoomEvents.Event.EXAM_OPENED);
    }

    @Test
    void cancelled_session_gets_cancelled_event() {
        ExamSession session = session(SessionStatus.CANCELLED);
        when(participantRepository.existsBySessionIdAndStudentId(SESSION, STUDENT)).thenReturn(true);
        when(sessionRepository.findById(SESSION)).thenReturn(Optional.of(session));

        SseEmitter emitter = service.waitingRoomEvents(STUDENT, SESSION);

        verify(waitingRoomEvents).sendAndComplete(eq(emitter), eq(WaitingRoomEvents.Event.EXAM_CANCELLED));
    }

    private static ExamSession session(SessionStatus status) {
        ExamSession session = mock(ExamSession.class);
        when(session.getStatus()).thenReturn(status);
        return session;
    }
}
