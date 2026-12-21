package vn.exampractice.examination.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import vn.exampractice.classroom.ClassroomApi;
import vn.exampractice.classroom.dto.ClassroomStudent;
import vn.exampractice.classroom.dto.ClassroomSummary;
import vn.exampractice.examination.dto.SessionClassroom;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Nối kỳ thi với lớp học (ADR-0037): giao lớp, chụp danh sách, đếm người đã vào. */
@ExtendWith(MockitoExtension.class)
class SessionClassroomsTest {

    private static final long TEACHER = 9L;
    private static final long SESSION = 7L;
    private static final Instant NOW = Instant.parse("2026-12-21T08:00:00Z");

    @Mock
    private SessionClassRepository classRepository;

    @Mock
    private SessionRosterRepository rosterRepository;

    @Mock
    private SessionParticipantRepository participantRepository;

    @Mock
    private ClassroomApi classroomApi;

    @InjectMocks
    private SessionClassrooms classrooms;

    @Captor
    private ArgumentCaptor<List<SessionClass>> savedClasses;

    @Captor
    private ArgumentCaptor<List<SessionClass>> deletedClasses;

    @Captor
    private ArgumentCaptor<List<SessionRosterEntry>> savedRoster;

    @Test
    void assign_only_checks_and_adds_new_classes_and_removes_missing_ones() {
        SessionClass kept = new SessionClass(SESSION, 1L, "10A1");
        SessionClass dropped = new SessionClass(SESSION, 2L, "10A2");
        when(classRepository.findBySessionIdInOrderByIdAsc(List.of(SESSION))).thenReturn(List.of(kept, dropped));
        when(classroomApi.findAssignableClassrooms(Set.of(3L), TEACHER))
                .thenReturn(List.of(new ClassroomSummary(3L, "10A3")));

        classrooms.assign(session(AccessMode.CLASS), List.of(1L, 3L, 3L));

        verify(classRepository).deleteAll(deletedClasses.capture());
        assertThat(deletedClasses.getValue()).containsExactly(dropped);
        verify(classRepository).saveAll(savedClasses.capture());
        assertThat(savedClasses.getValue()).extracting(SessionClass::getClassroomId, SessionClass::getClassroomName)
                .containsExactly(tuple(3L, "10A3"));
    }

    @Test
    void class_of_another_teacher_or_archived_is_rejected_and_nothing_is_saved() {
        when(classroomApi.findAssignableClassrooms(Set.of(1L, 2L), TEACHER))
                .thenReturn(List.of(new ClassroomSummary(1L, "10A1")));

        assertThatThrownBy(() -> classrooms.assign(session(AccessMode.CLASS), List.of(1L, 2L)))
                .isInstanceOfSatisfying(BusinessException.class, e -> assertThat(e.getErrorCode())
                        .isEqualTo(ExaminationErrorCode.CLASSROOM_NOT_AVAILABLE));
        verify(classRepository, never()).saveAll(any());
    }

    @Test
    void roster_keeps_one_row_per_class_for_a_student_in_two_classes() {
        when(classRepository.findBySessionIdInOrderByIdAsc(List.of(SESSION)))
                .thenReturn(List.of(new SessionClass(SESSION, 1L, "10A1"), new SessionClass(SESSION, 2L, "10A2")));
        when(classroomApi.findStudents(List.of(1L, 2L)))
                .thenReturn(List.of(new ClassroomStudent(1L, 5L), new ClassroomStudent(2L, 5L)));

        classrooms.captureRoster(session(AccessMode.CLASS));

        verify(rosterRepository).saveAll(savedRoster.capture());
        assertThat(savedRoster.getValue())
                .extracting(SessionRosterEntry::getClassroomId, SessionRosterEntry::getStudentId)
                .containsExactly(tuple(1L, 5L), tuple(2L, 5L));
    }

    @Test
    void code_session_has_no_roster() {
        classrooms.captureRoster(session(AccessMode.CODE));

        verifyNoInteractions(rosterRepository, classroomApi);
    }

    @Test
    void student_without_class_is_never_assigned() {
        when(classroomApi.findClassroomIdsOfStudent(5L)).thenReturn(Set.of());

        assertThat(classrooms.isAssigned(SESSION, 5L)).isFalse();
        verifyNoInteractions(classRepository);
    }

    @Test
    void progress_uses_roster_when_closed_and_current_class_when_active() {
        ExamSession closed = withStatus(1L, SessionStatus.CLOSED);
        ExamSession open = withStatus(2L, SessionStatus.OPEN);
        ExamSession cancelled = withStatus(3L, SessionStatus.CANCELLED);
        SessionRosterRepository.RosterCount roster = mock(SessionRosterRepository.RosterCount.class);
        when(roster.getSessionId()).thenReturn(1L);
        when(roster.getAssigned()).thenReturn(40L);
        when(roster.getJoined()).thenReturn(38L);
        when(rosterRepository.countBySessionIds(12L, List.of(1L))).thenReturn(List.of(roster));
        when(classroomApi.findStudents(List.of(12L)))
                .thenReturn(List.of(new ClassroomStudent(12L, 5L), new ClassroomStudent(12L, 6L)));
        SessionParticipantRepository.SessionCount joined = mock(SessionParticipantRepository.SessionCount.class);
        when(joined.getSessionId()).thenReturn(2L);
        when(joined.getTotal()).thenReturn(1L);
        when(participantRepository.countBySessionIdsAndStudentIds(List.of(2L), List.of(5L, 6L)))
                .thenReturn(List.of(joined));

        assertThat(classrooms.progress(12L, List.of(closed, open, cancelled))).isEqualTo(Map.of(
                1L, new SessionResponse.ClassProgress(40, 38),
                2L, new SessionResponse.ClassProgress(2, 1)));
    }

    @Test
    void students_by_class_follow_the_current_class_while_the_session_is_active() {
        when(classRepository.findBySessionIdInOrderByIdAsc(List.of(SESSION)))
                .thenReturn(List.of(new SessionClass(SESSION, 1L, "10A1"), new SessionClass(SESSION, 2L, "10A2")));
        when(classroomApi.findStudents(List.of(1L, 2L))).thenReturn(List.of(new ClassroomStudent(1L, 5L)));

        assertThat(classrooms.studentsByClass(session(AccessMode.CLASS))).containsExactly(
                new SessionClassroom(1L, "10A1", List.of(5L)), new SessionClassroom(2L, "10A2", List.of()));
        verifyNoInteractions(rosterRepository);
    }

    @Test
    void students_by_class_come_from_the_roster_once_closed() {
        ExamSession closed = withStatus(SESSION, SessionStatus.CLOSED);
        when(classRepository.findBySessionIdInOrderByIdAsc(List.of(SESSION)))
                .thenReturn(List.of(new SessionClass(SESSION, 1L, "10A1")));
        when(rosterRepository.findBySessionIdOrderByIdAsc(SESSION)).thenReturn(List.of(
                new SessionRosterEntry(SESSION, 1L, 5L), new SessionRosterEntry(SESSION, 1L, 6L)));

        assertThat(classrooms.studentsByClass(closed))
                .containsExactly(new SessionClassroom(1L, "10A1", List.of(5L, 6L)));
        verifyNoInteractions(classroomApi);
    }

    @Test
    void code_or_cancelled_session_has_no_assigned_students() {
        assertThat(classrooms.studentsByClass(session(AccessMode.CODE))).isEmpty();
        assertThat(classrooms.studentsByClass(withStatus(SESSION, SessionStatus.CANCELLED))).isEmpty();
        verifyNoInteractions(classRepository, rosterRepository, classroomApi);
    }

    @Test
    void student_in_two_classes_is_not_joined_once() {
        List<SessionClassroom> assigned = List.of(new SessionClassroom(1L, "10A1", List.of(5L, 6L)),
                new SessionClassroom(2L, "10A2", List.of(6L, 7L)));

        assertThat(SessionClassrooms.notJoined(assigned, Set.of(5L))).containsExactly(6L, 7L);
    }

    private static ExamSession withStatus(long id, SessionStatus status) {
        ExamSession session = session(AccessMode.CLASS);
        ReflectionTestUtils.setField(session, "id", id);
        ReflectionTestUtils.setField(session, "status", status);
        return session;
    }

    private static ExamSession session(AccessMode mode) {
        ExamSession session = ExamSession.schedule(TEACHER, 1L, "Kiểm tra", NOW, NOW.plus(Duration.ofHours(1)),
                ResultVisibility.SCORE, false, 10, "ABC123", mode, NOW);
        ReflectionTestUtils.setField(session, "id", SESSION);
        return session;
    }
}
