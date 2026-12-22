package vn.exampractice.classroom.internal;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;
import vn.exampractice.classroom.event.ClassJoinRequestedEvent;
import vn.exampractice.identity.IdentityApi;
import vn.exampractice.identity.dto.UserSummary;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Học sinh vào lớp bằng mã (ADR-0037): thứ tự kiểm tra và lúc nào tính là một lần sai. */
@ExtendWith(MockitoExtension.class)
class StudentClassroomServiceTest {

    private static final long TEACHER = 9L;
    private static final long STUDENT = 5L;
    private static final long CLASSROOM = 12L;
    private static final String CODE = "ABCD2345";

    @Mock
    private ClassroomRepository classroomRepository;

    @Mock
    private ClassMemberRepository memberRepository;

    @Mock
    private ClassJoinFailureRepository failureRepository;

    @Mock
    private ClassJoinFailureRecorder failureRecorder;

    @Mock
    private IdentityApi identityApi;

    @Mock
    private ApplicationEventPublisher events;

    @InjectMocks
    private StudentClassroomService service;

    private Classroom classroom;

    @BeforeEach
    void setUp() {
        classroom = Classroom.create(TEACHER, "10A1", CODE, Instant.now());
        ReflectionTestUtils.setField(classroom, "id", CLASSROOM);
        lenient().when(classroomRepository.findByJoinCode(CODE)).thenReturn(Optional.of(classroom));
        lenient().when(identityApi.findUsers(List.of(TEACHER)))
                .thenReturn(Map.of(TEACHER, new UserSummary(TEACHER, "gv", "Trần Bình")));
    }

    @Test
    void right_code_asks_to_join_ignoring_case_and_spaces() {
        MyClassroomResponse joined = service.join(STUDENT, " abcd2345 ");

        assertThat(joined).isEqualTo(new MyClassroomResponse(CLASSROOM, "10A1", "Trần Bình", true));
        verify(events).publishEvent(new ClassJoinRequestedEvent(CLASSROOM, "10A1", TEACHER));
        ArgumentCaptor<ClassMember> saved = ArgumentCaptor.forClass(ClassMember.class);
        verify(memberRepository).save(saved.capture());
        assertThat(saved.getValue().getClassroomId()).isEqualTo(CLASSROOM);
        assertThat(saved.getValue().getStudentId()).isEqualTo(STUDENT);
        assertThat(saved.getValue().getStatus()).isEqualTo(MemberStatus.PENDING);
    }

    @Test
    void unknown_code_is_counted_as_failure() {
        assertFails("XXXXXXXX", ClassroomErrorCode.INVALID_CLASS_CODE);

        verify(failureRecorder).record(eq(STUDENT), any());
    }

    @Test
    void locked_or_archived_classroom_is_rejected_without_counting() {
        classroom.lockJoin();
        assertFails(CODE, ClassroomErrorCode.INVALID_CLASS_CODE);
        classroom.archive(Instant.now());
        assertFails(CODE, ClassroomErrorCode.INVALID_CLASS_CODE);

        verifyNoInteractions(failureRecorder);
        verify(memberRepository, never()).save(any());
    }

    @Test
    void current_member_gets_classroom_back_even_when_locked() {
        classroom.lockJoin();
        givenMember();

        MyClassroomResponse joined = service.join(STUDENT, CODE);

        assertThat(joined.id()).isEqualTo(CLASSROOM);
        assertThat(joined.pending()).isFalse();
        verify(memberRepository, never()).save(any());
    }

    @Test
    void removed_member_cannot_come_back_by_code_until_approved() {
        ClassMember member = givenMember();
        member.remove();
        assertFails(CODE, ClassroomErrorCode.CLASS_MEMBER_REMOVED);
        verifyNoInteractions(failureRecorder);

        member.approve(Instant.now());
        assertThat(service.join(STUDENT, CODE).id()).isEqualTo(CLASSROOM);
    }

    @Test
    void asking_again_while_waiting_does_not_add_another_request() {
        when(memberRepository.findByClassroomIdAndStudentId(CLASSROOM, STUDENT))
                .thenReturn(Optional.of(ClassMember.request(CLASSROOM, STUDENT, Instant.now())));

        assertThat(service.join(STUDENT, CODE).pending()).isTrue();
        verify(memberRepository, never()).save(any());
    }

    @Test
    void only_a_waiting_request_can_be_cancelled() {
        when(memberRepository.deleteByStatus(CLASSROOM, STUDENT, MemberStatus.PENDING)).thenReturn(1, 0);

        service.cancelRequest(STUDENT, CLASSROOM);

        assertThatThrownBy(() -> service.cancelRequest(STUDENT, CLASSROOM)).isInstanceOfSatisfying(
                BusinessException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(ClassroomErrorCode.CLASS_REQUEST_NOT_PENDING));
    }

    @Test
    void list_marks_classrooms_waiting_for_approval() {
        when(memberRepository.findByStudentIdAndStatusIn(STUDENT, List.of(MemberStatus.ACTIVE, MemberStatus.PENDING)))
                .thenReturn(List.of(ClassMember.request(CLASSROOM, STUDENT, Instant.now())));
        when(classroomRepository.findByIdInAndArchivedAtIsNullOrderByNameAscIdAsc(Set.of(CLASSROOM)))
                .thenReturn(List.of(classroom));

        assertThat(service.list(STUDENT)).containsExactly(new MyClassroomResponse(CLASSROOM, "10A1", "Trần Bình", true));
    }

    @Test
    void five_recent_failures_block_even_the_right_code() {
        List<ClassJoinFailure> failures = Stream.generate(() -> new ClassJoinFailure(STUDENT, Instant.now()))
                .limit(5).toList();
        when(failureRepository.findTop5ByStudentIdAndFailedAtAfterOrderByFailedAtDesc(eq(STUDENT), any()))
                .thenReturn(failures);

        assertFails(CODE, ClassroomErrorCode.CLASS_CODE_ATTEMPTS_EXCEEDED);
        verifyNoInteractions(classroomRepository, failureRecorder);
    }

    @Test
    void outsider_and_archived_classroom_look_missing() {
        assertThatThrownBy(() -> service.get(STUDENT, CLASSROOM)).isInstanceOfSatisfying(BusinessException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(ClassroomErrorCode.CLASSROOM_NOT_FOUND));

        when(memberRepository.existsByClassroomIdAndStudentIdAndStatus(CLASSROOM, STUDENT, MemberStatus.ACTIVE))
                .thenReturn(true);
        when(classroomRepository.findById(CLASSROOM)).thenReturn(Optional.of(classroom));
        assertThat(service.get(STUDENT, CLASSROOM).name()).isEqualTo("10A1");

        classroom.archive(Instant.now());
        assertThatThrownBy(() -> service.get(STUDENT, CLASSROOM)).isInstanceOf(BusinessException.class);
    }

    private ClassMember givenMember() {
        ClassMember member = ClassMember.request(CLASSROOM, STUDENT, Instant.now());
        member.approve(Instant.now());
        when(memberRepository.findByClassroomIdAndStudentId(CLASSROOM, STUDENT)).thenReturn(Optional.of(member));
        return member;
    }

    private void assertFails(String code, ClassroomErrorCode expected) {
        assertThatThrownBy(() -> service.join(STUDENT, code)).isInstanceOfSatisfying(BusinessException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(expected));
    }
}
