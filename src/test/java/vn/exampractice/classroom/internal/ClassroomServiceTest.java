package vn.exampractice.classroom.internal;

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
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.util.ReflectionTestUtils;
import vn.exampractice.classroom.event.ClassMembersApprovedEvent;
import vn.exampractice.identity.IdentityApi;
import vn.exampractice.identity.dto.UserSummary;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Giáo viên quản lý lớp và thành viên (ADR-0037). */
@ExtendWith(MockitoExtension.class)
class ClassroomServiceTest {

    private static final long TEACHER = 9L;
    private static final long STUDENT = 5L;
    private static final long CLASSROOM = 12L;

    @Mock
    private ClassroomRepository classroomRepository;

    @Mock
    private ClassMemberRepository memberRepository;

    @Mock
    private JoinCodeGenerator codeGenerator;

    @Mock
    private IdentityApi identityApi;

    @Mock
    private ApplicationEventPublisher events;

    @InjectMocks
    private ClassroomService service;

    private Classroom classroom;

    @BeforeEach
    void setUp() {
        classroom = Classroom.create(TEACHER, "10A1", "ABCD2345", Instant.now());
        ReflectionTestUtils.setField(classroom, "id", CLASSROOM);
        lenient().when(classroomRepository.findByIdAndTeacherId(CLASSROOM, TEACHER)).thenReturn(Optional.of(classroom));
    }

    @Test
    void create_skips_a_code_already_in_use() {
        when(codeGenerator.next()).thenReturn("AAAA2222", "BBBB3333");
        when(classroomRepository.existsByJoinCode("AAAA2222")).thenReturn(true);
        when(classroomRepository.save(any())).thenAnswer(call -> call.getArgument(0));

        ClassroomResponse created = service.create(TEACHER, new ClassroomRequest("10A1"));

        assertThat(created.joinCode()).isEqualTo("BBBB3333");
        assertThat(created.memberCount()).isZero();
    }

    @Test
    void name_of_another_active_classroom_cannot_be_reused() {
        Classroom other = Classroom.create(TEACHER, "Toán 10A2", "WXYZ2345", Instant.now());
        ReflectionTestUtils.setField(other, "id", 13L);
        when(classroomRepository.findByTeacherIdAndArchivedAtIsNullOrderByCreatedAtDescIdDesc(TEACHER))
                .thenReturn(List.of(classroom, other));

        assertFails(() -> service.create(TEACHER, new ClassroomRequest(" toán  10a2 ")),
                ClassroomErrorCode.CLASSROOM_NAME_TAKEN);
        assertFails(() -> service.rename(TEACHER, CLASSROOM, new ClassroomRequest("TOÁN 10A2")),
                ClassroomErrorCode.CLASSROOM_NAME_TAKEN);
        assertThat(classroom.getName()).isEqualTo("10A1");

        // Chỉ đổi hoa thường tên của chính mình thì được.
        assertThat(service.rename(TEACHER, CLASSROOM, new ClassroomRequest("10a1")).name()).isEqualTo("10a1");
    }

    @Test
    void classroom_is_not_restored_while_its_name_is_in_use() {
        classroom.archive(Instant.now());
        Classroom other = Classroom.create(TEACHER, "10A1", "WXYZ2345", Instant.now());
        ReflectionTestUtils.setField(other, "id", 13L);
        when(classroomRepository.findByTeacherIdAndArchivedAtIsNullOrderByCreatedAtDescIdDesc(TEACHER))
                .thenReturn(List.of(other));

        assertFails(() -> service.unarchive(TEACHER, CLASSROOM), ClassroomErrorCode.CLASSROOM_NAME_TAKEN);
        assertThat(classroom.isArchived()).isTrue();

        other.rename("10A1 mới");
        assertThat(service.unarchive(TEACHER, CLASSROOM).archived()).isFalse();
    }

    @Test
    void classroom_of_another_teacher_is_not_found() {
        assertFails(() -> service.get(8L, CLASSROOM), ClassroomErrorCode.CLASSROOM_NOT_FOUND);
        assertFails(() -> service.archive(8L, CLASSROOM), ClassroomErrorCode.CLASSROOM_NOT_FOUND);
        assertFails(() -> service.unarchive(8L, CLASSROOM), ClassroomErrorCode.CLASSROOM_NOT_FOUND);
        assertFails(() -> service.removeMember(8L, CLASSROOM, STUDENT), ClassroomErrorCode.CLASSROOM_NOT_FOUND);
    }

    @Test
    void removed_member_can_be_approved_again() {
        ClassMember member = ClassMember.request(CLASSROOM, STUDENT, Instant.now());
        when(memberRepository.findByClassroomIdAndStudentId(CLASSROOM, STUDENT)).thenReturn(Optional.of(member));
        when(memberRepository.findByClassroomIdAndStudentIdIn(CLASSROOM, Set.of(STUDENT))).thenReturn(List.of(member));

        service.removeMember(TEACHER, CLASSROOM, STUDENT);
        assertThat(member.getStatus()).isEqualTo(MemberStatus.REMOVED);

        service.approveMembers(TEACHER, CLASSROOM, List.of(STUDENT));
        assertThat(member.getStatus()).isEqualTo(MemberStatus.ACTIVE);
    }

    /** Lúc vào lớp là lúc được duyệt; người đã trong lớp mà duyệt lại thì không đổi. */
    @Test
    void approving_sets_the_joined_time_once() {
        Instant requested = Instant.parse("2026-12-21T08:00:00Z");
        ClassMember member = ClassMember.request(CLASSROOM, STUDENT, requested);
        when(memberRepository.findByClassroomIdAndStudentIdIn(CLASSROOM, Set.of(STUDENT))).thenReturn(List.of(member));

        service.approveMembers(TEACHER, CLASSROOM, List.of(STUDENT, STUDENT));
        Instant approved = member.getJoinedAt();
        assertThat(approved).isAfter(requested);

        service.approveMembers(TEACHER, CLASSROOM, List.of(STUDENT));
        assertThat(member.getJoinedAt()).isEqualTo(approved);
        // Duyệt lại người đã ở trong lớp thì không báo lần nữa.
        verify(events).publishEvent(new ClassMembersApprovedEvent(CLASSROOM, "10A1", List.of(STUDENT)));
    }

    @Test
    void nobody_is_approved_when_one_student_never_asked_to_join() {
        ClassMember member = ClassMember.request(CLASSROOM, STUDENT, Instant.now());
        when(memberRepository.findByClassroomIdAndStudentIdIn(CLASSROOM, Set.of(STUDENT, 404L)))
                .thenReturn(List.of(member));

        assertFails(() -> service.approveMembers(TEACHER, CLASSROOM, List.of(STUDENT, 404L)),
                ClassroomErrorCode.CLASS_MEMBER_NOT_FOUND);
        assertThat(member.getStatus()).isEqualTo(MemberStatus.PENDING);
    }

    @Test
    void only_the_owner_can_approve() {
        assertFails(() -> service.approveMembers(8L, CLASSROOM, List.of(STUDENT)),
                ClassroomErrorCode.CLASSROOM_NOT_FOUND);
        verifyNoInteractions(memberRepository);
    }

    @Test
    void unknown_member_and_archived_classroom_are_rejected() {
        assertFails(() -> service.removeMember(TEACHER, CLASSROOM, 404L), ClassroomErrorCode.CLASS_MEMBER_NOT_FOUND);

        classroom.archive(Instant.now());
        assertFails(() -> service.removeMember(TEACHER, CLASSROOM, STUDENT), ClassroomErrorCode.CLASSROOM_ARCHIVED);
    }

    @Test
    void members_page_ignores_client_sort_and_adds_names() {
        ClassMember member = ClassMember.request(CLASSROOM, STUDENT, Instant.now());
        PageRequest unsorted = PageRequest.of(0, 20);
        when(memberRepository.findByClassroomIdAndStatusOrderByJoinedAtAscIdAsc(CLASSROOM, MemberStatus.ACTIVE, unsorted))
                .thenReturn(new PageImpl<>(List.of(member), unsorted, 1));
        when(identityApi.findUsers(List.of(STUDENT)))
                .thenReturn(Map.of(STUDENT, new UserSummary(STUDENT, "an", "Nguyễn An")));

        ClassMemberResponse row = service.members(TEACHER, CLASSROOM, MemberStatus.ACTIVE,
                PageRequest.of(0, 20, Sort.by("fullName"))).content().getFirst();

        assertThat(row.username()).isEqualTo("an");
        assertThat(row.fullName()).isEqualTo("Nguyễn An");
    }

    private static void assertFails(org.assertj.core.api.ThrowableAssert.ThrowingCallable action,
                                    ClassroomErrorCode expected) {
        assertThatThrownBy(action).isInstanceOfSatisfying(BusinessException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(expected));
    }
}
