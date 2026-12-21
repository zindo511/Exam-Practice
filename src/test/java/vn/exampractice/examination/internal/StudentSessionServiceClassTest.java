package vn.exampractice.examination.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.util.ReflectionTestUtils;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Học sinh vào kỳ thi giao cho lớp (ADR-0037): có mã hay không, ai được vào, báo lỗi gì. */
@ExtendWith(MockitoExtension.class)
class StudentSessionServiceClassTest {

    private static final long STUDENT = 5L;
    private static final long SESSION = 7L;
    private static final String CODE = "ABC123";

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
    void class_member_joins_without_code() {
        givenById(session(AccessMode.CLASS));
        when(sessionClassrooms.isAssigned(SESSION, STUDENT)).thenReturn(true);

        assertThat(service.joinAssigned(STUDENT, SESSION).joined()).isTrue();
        verify(participantRepository).save(any());
    }

    @Test
    void outsider_and_code_session_look_missing_without_code() {
        givenById(session(AccessMode.CLASS));
        assertFails(() -> service.joinAssigned(STUDENT, SESSION), ExaminationErrorCode.SESSION_NOT_FOUND);

        givenById(session(AccessMode.CODE));
        assertFails(() -> service.joinAssigned(STUDENT, SESSION), ExaminationErrorCode.SESSION_NOT_FOUND);
        verify(participantRepository, never()).save(any());
    }

    @Test
    void locked_session_rejects_class_member_but_not_someone_already_in() {
        ExamSession session = session(AccessMode.CLASS);
        session.lockJoin();
        givenById(session);
        when(sessionClassrooms.isAssigned(SESSION, STUDENT)).thenReturn(true);
        assertFails(() -> service.joinAssigned(STUDENT, SESSION), ExaminationErrorCode.SESSION_JOIN_CLOSED);

        when(participantRepository.existsBySessionIdAndStudentId(SESSION, STUDENT)).thenReturn(true);
        assertThat(service.joinAssigned(STUDENT, SESSION).joined()).isTrue();
        verify(participantRepository, never()).save(any());
    }

    @Test
    void outsider_with_right_code_is_told_to_join_the_class_and_not_counted() {
        givenByCode(session(AccessMode.CLASS));

        assertFails(() -> service.join(STUDENT, CODE), ExaminationErrorCode.NOT_CLASS_MEMBER);
        verifyNoInteractions(failureRecorder);
        verify(participantRepository, never()).save(any());
    }

    /** Kỳ thi đã khóa thì không dẫn học sinh đi vào lớp cho mất công. */
    @Test
    void locked_class_session_reports_invalid_code_before_checking_the_class() {
        ExamSession session = session(AccessMode.CLASS);
        session.lockJoin();
        givenByCode(session);

        assertFails(() -> service.join(STUDENT, CODE), ExaminationErrorCode.INVALID_ACCESS_CODE);
        verifyNoInteractions(sessionClassrooms);
    }

    @Test
    void class_member_may_use_the_code_and_code_session_ignores_classes() {
        givenByCode(session(AccessMode.CLASS));
        when(sessionClassrooms.isAssigned(SESSION, STUDENT)).thenReturn(true);
        assertThat(service.join(STUDENT, CODE).id()).isEqualTo(SESSION);

        givenByCode(session(AccessMode.CODE));
        assertThat(service.join(6L, CODE).id()).isEqualTo(SESSION);
        verify(sessionClassrooms, never()).isAssigned(SESSION, 6L);
    }

    @Test
    void assigned_session_not_joined_yet_is_marked() {
        PageRequest earliest = PageRequest.of(0, 20, Sort.by(Sort.Order.asc("startAt"), Sort.Order.asc("id")));
        when(sessionClassrooms.classroomIdsOf(STUDENT)).thenReturn(Set.of(12L));
        when(sessionRepository.findUpcomingFor(STUDENT, Set.of(12L), 12L, earliest))
                .thenReturn(new PageImpl<>(List.of(session(AccessMode.CLASS)), earliest, 1));

        MySessionResponse row = service.mySessions(STUDENT, MySessionScope.UPCOMING, 12L, PageRequest.of(0, 20))
                .content().getFirst();

        assertThat(row.joined()).isFalse();
    }

    private void givenById(ExamSession session) {
        when(sessionRepository.findById(SESSION)).thenReturn(Optional.of(session));
    }

    private void givenByCode(ExamSession session) {
        when(sessionRepository.findByAccessCode(CODE)).thenReturn(Optional.of(session));
    }

    private static ExamSession session(AccessMode mode) {
        Instant now = Instant.now();
        ExamSession session = ExamSession.schedule(9L, 1L, "Kiểm tra", now, now.plus(Duration.ofHours(1)),
                ResultVisibility.SCORE, false, 10, CODE, mode, now);
        ReflectionTestUtils.setField(session, "id", SESSION);
        return session;
    }

    private static void assertFails(org.assertj.core.api.ThrowableAssert.ThrowingCallable action,
                                    ExaminationErrorCode expected) {
        assertThatThrownBy(action).isInstanceOfSatisfying(BusinessException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(expected));
    }
}
