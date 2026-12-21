package vn.exampractice.classroom.internal;

import java.time.Instant;

import org.junit.jupiter.api.Test;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Luật của {@link Classroom} (ADR-0037). */
class ClassroomTest {

    private static final Instant NOW = Instant.parse("2026-12-21T08:00:00Z");

    @Test
    void new_classroom_trims_name_and_accepts_members() {
        Classroom classroom = Classroom.create(1L, "  10A1 ", "ABCD2345", NOW);

        assertThat(classroom.getName()).isEqualTo("10A1");
        assertThat(classroom.isJoinOpen()).isTrue();
        assertThat(classroom.isArchived()).isFalse();
    }

    @Test
    void archived_classroom_rejects_every_change() {
        Classroom classroom = Classroom.create(1L, "10A1", "ABCD2345", NOW);
        classroom.archive(NOW);

        assertThat(classroom.isJoinOpen()).isFalse();
        assertArchived(() -> classroom.rename("10A2"));
        assertArchived(() -> classroom.changeJoinCode("WXYZ2345"));
        assertArchived(classroom::unlockJoin);
        assertArchived(classroom::lockJoin);
        assertArchived(() -> classroom.archive(NOW));
    }

    @Test
    void unarchived_classroom_accepts_members_again() {
        Classroom classroom = Classroom.create(1L, "10A1", "ABCD2345", NOW);
        classroom.archive(NOW);

        classroom.unarchive();

        assertThat(classroom.isArchived()).isFalse();
        assertThat(classroom.isJoinOpen()).isTrue();
    }

    /** Khôi phục nhầm lớp đang dùng thì không tự mở khóa lớp giáo viên đã khóa. */
    @Test
    void unarchiving_an_active_classroom_changes_nothing() {
        Classroom classroom = Classroom.create(1L, "10A1", "ABCD2345", NOW);
        classroom.lockJoin();

        classroom.unarchive();

        assertThat(classroom.isJoinOpen()).isFalse();
    }

    @Test
    void invalid_name_or_code_is_rejected() {
        assertThatIllegalArgumentException().isThrownBy(() -> Classroom.create(1L, " ", "ABCD2345", NOW));
        assertThatIllegalArgumentException().isThrownBy(() -> Classroom.create(1L, "a".repeat(101), "ABCD2345", NOW));
        assertThatIllegalArgumentException().isThrownBy(() -> Classroom.create(1L, "10A1", "ABC234", NOW));
    }

    @Test
    void generated_codes_are_valid() {
        JoinCodeGenerator generator = new JoinCodeGenerator();
        for (int i = 0; i < 200; i++) {
            assertThat(generator.next()).matches("[A-HJKMNP-Z2-9]{8}");
        }
    }

    private static void assertArchived(org.assertj.core.api.ThrowableAssert.ThrowingCallable action) {
        assertThatThrownBy(action).isInstanceOfSatisfying(BusinessException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(ClassroomErrorCode.CLASSROOM_ARCHIVED));
    }
}
