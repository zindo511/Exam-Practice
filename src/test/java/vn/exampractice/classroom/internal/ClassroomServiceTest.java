package vn.exampractice.classroom.internal;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.util.ReflectionTestUtils;
import vn.exampractice.identity.IdentityApi;
import vn.exampractice.identity.dto.UserSummary;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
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
    void classroom_of_another_teacher_is_not_found() {
        assertFails(() -> service.get(8L, CLASSROOM), ClassroomErrorCode.CLASSROOM_NOT_FOUND);
        assertFails(() -> service.archive(8L, CLASSROOM), ClassroomErrorCode.CLASSROOM_NOT_FOUND);
        assertFails(() -> service.removeMember(8L, CLASSROOM, STUDENT), ClassroomErrorCode.CLASSROOM_NOT_FOUND);
    }

    @Test
    void remove_and_restore_keep_the_same_member() {
        ClassMember member = ClassMember.join(CLASSROOM, STUDENT, Instant.now());
        when(memberRepository.findByClassroomIdAndStudentId(CLASSROOM, STUDENT)).thenReturn(Optional.of(member));

        service.removeMember(TEACHER, CLASSROOM, STUDENT);
        assertThat(member.getStatus()).isEqualTo(MemberStatus.REMOVED);

        service.restoreMember(TEACHER, CLASSROOM, STUDENT);
        assertThat(member.getStatus()).isEqualTo(MemberStatus.ACTIVE);
    }

    @Test
    void unknown_member_and_archived_classroom_are_rejected() {
        assertFails(() -> service.removeMember(TEACHER, CLASSROOM, 404L), ClassroomErrorCode.CLASS_MEMBER_NOT_FOUND);

        classroom.archive(Instant.now());
        assertFails(() -> service.removeMember(TEACHER, CLASSROOM, STUDENT), ClassroomErrorCode.CLASSROOM_ARCHIVED);
    }

    @Test
    void members_page_ignores_client_sort_and_adds_names() {
        ClassMember member = ClassMember.join(CLASSROOM, STUDENT, Instant.now());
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
