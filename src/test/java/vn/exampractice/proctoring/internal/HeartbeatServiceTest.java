package vn.exampractice.proctoring.internal;

import java.time.Instant;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import vn.exampractice.examination.ExaminationApi;
import vn.exampractice.examination.dto.AttemptRef;
import vn.exampractice.examination.dto.AttemptState;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Unit test cho {@link HeartbeatService} (ADR-0031). */
@ExtendWith(MockitoExtension.class)
class HeartbeatServiceTest {

    private static final long ATTEMPT = 12L;
    private static final long SESSION = 5L;
    private static final long STUDENT = 9L;
    private static final long OTHER_STUDENT = 10L;

    @Mock
    private ProctorPresenceRepository presenceRepository;

    @Mock
    private ExaminationApi examinationApi;

    @InjectMocks
    private HeartbeatService service;

    @Test
    void heartbeat_of_own_proctored_attempt_in_progress_is_upserted() {
        givenAttempt(AttemptState.IN_PROGRESS, true);
        Instant before = Instant.now();

        service.beat(STUDENT, ATTEMPT, 8);

        ArgumentCaptor<Instant> lastSeen = ArgumentCaptor.forClass(Instant.class);
        verify(presenceRepository).upsert(eq(ATTEMPT), eq(SESSION), eq(STUDENT), lastSeen.capture(), eq(8));
        assertThat(lastSeen.getValue()).isBetween(before, Instant.now());
    }

    @Test
    void heartbeat_without_current_question_is_allowed() {
        givenAttempt(AttemptState.IN_PROGRESS, true);

        service.beat(STUDENT, ATTEMPT, null);

        verify(presenceRepository).upsert(eq(ATTEMPT), eq(SESSION), eq(STUDENT), any(Instant.class), eq(null));
    }

    @Test
    void attempt_of_another_student_is_not_found() {
        when(examinationApi.findAttemptOfStudent(ATTEMPT, OTHER_STUDENT)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.beat(OTHER_STUDENT, ATTEMPT, 1))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ProctoringErrorCode.ATTEMPT_NOT_FOUND));

        verify(presenceRepository, never()).upsert(any(), any(), any(), any(), any());
    }

    @ParameterizedTest
    @EnumSource(value = AttemptState.class, mode = EnumSource.Mode.EXCLUDE, names = "IN_PROGRESS")
    void heartbeat_of_attempt_not_in_progress_is_ignored(AttemptState state) {
        givenAttempt(state, true);

        service.beat(STUDENT, ATTEMPT, 4);

        verify(presenceRepository, never()).upsert(any(), any(), any(), any(), any());
    }

    @Test
    void ignores_heartbeat_when_session_is_not_proctored() {
        givenAttempt(AttemptState.IN_PROGRESS, false);

        service.beat(STUDENT, ATTEMPT, 4);

        verify(presenceRepository, never()).upsert(any(), any(), any(), any(), any());
    }

    private void givenAttempt(AttemptState state, boolean proctored) {
        when(examinationApi.findAttemptOfStudent(ATTEMPT, STUDENT))
                .thenReturn(Optional.of(new AttemptRef(ATTEMPT, SESSION, STUDENT, state, proctored)));
    }
}
