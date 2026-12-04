package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Luật cây thư mục của {@link ExamFolderService} (ADR-0028). */
@ExtendWith(MockitoExtension.class)
class ExamFolderServiceTest {

    private static final Long TEACHER = 7L;
    private static final Instant NOW = Instant.parse("2026-12-05T08:00:00Z");

    @Mock
    private ExamFolderRepository folderRepository;

    @Mock
    private ExamRepository examRepository;

    @InjectMocks
    private ExamFolderService service;

    @Test
    void create_trims_name_and_saves_under_parent() {
        ExamFolder grade = folder(1L, null, "Khối 10");
        when(folderRepository.findByTeacherIdOrderByNameAsc(TEACHER)).thenReturn(List.of(grade));
        when(folderRepository.existsByIdAndTeacherId(1L, TEACHER)).thenReturn(true);
        when(folderRepository.save(any())).thenAnswer(call -> call.getArgument(0));

        ExamFolderResponse response = service.create(TEACHER, new ExamFolderRequest("  10A1 ", 1L));

        assertThat(response.name()).isEqualTo("10A1");
        assertThat(response.parentId()).isEqualTo(1L);
        assertThat(response.examCount()).isZero();
    }

    @Test
    void create_rejects_duplicate_name_among_siblings() {
        when(folderRepository.findByTeacherIdOrderByNameAsc(TEACHER)).thenReturn(List.of(folder(1L, null, "Khối 10")));

        assertCode(() -> service.create(TEACHER, new ExamFolderRequest("KHỐI 10", null)),
                ExamDesignErrorCode.EXAM_FOLDER_NAME_TAKEN);
    }

    @Test
    void create_rejects_foreign_parent() {
        when(folderRepository.existsByIdAndTeacherId(9L, TEACHER)).thenReturn(false);

        assertCode(() -> service.create(TEACHER, new ExamFolderRequest("10A1", 9L)),
                ExamDesignErrorCode.EXAM_FOLDER_NOT_FOUND);
    }

    @Test
    void create_rejects_sixth_level() {
        List<ExamFolder> chain = List.of(folder(1L, null, "1"), folder(2L, 1L, "2"), folder(3L, 2L, "3"),
                folder(4L, 3L, "4"), folder(5L, 4L, "5"));
        when(folderRepository.findByTeacherIdOrderByNameAsc(TEACHER)).thenReturn(chain);
        when(folderRepository.existsByIdAndTeacherId(5L, TEACHER)).thenReturn(true);

        assertCode(() -> service.create(TEACHER, new ExamFolderRequest("6", 5L)),
                ExamDesignErrorCode.EXAM_FOLDER_TOO_DEEP);
    }

    @Test
    void move_rejects_moving_into_own_subfolder() {
        ExamFolder grade = folder(1L, null, "Khối 10");
        when(folderRepository.findByIdAndTeacherId(1L, TEACHER)).thenReturn(Optional.of(grade));
        when(folderRepository.findByTeacherIdOrderByNameAsc(TEACHER))
                .thenReturn(List.of(grade, folder(2L, 1L, "10A1")));
        when(folderRepository.existsByIdAndTeacherId(2L, TEACHER)).thenReturn(true);

        assertCode(() -> service.update(TEACHER, 1L, new ExamFolderRequest("Khối 10", 2L)),
                ExamDesignErrorCode.EXAM_FOLDER_INVALID_PARENT);
    }

    @Test
    void move_rejects_tree_deeper_than_limit() {
        // Cây con 3 cấp (10 › 11 › 12) chuyển vào thư mục cấp 3 thành 6 cấp.
        ExamFolder moving = folder(10L, null, "Khối 10");
        when(folderRepository.findByIdAndTeacherId(10L, TEACHER)).thenReturn(Optional.of(moving));
        when(folderRepository.findByTeacherIdOrderByNameAsc(TEACHER)).thenReturn(List.of(
                moving, folder(11L, 10L, "10A1"), folder(12L, 11L, "HK1"),
                folder(1L, null, "Năm học"), folder(2L, 1L, "2026"), folder(3L, 2L, "Toán")));
        when(folderRepository.existsByIdAndTeacherId(3L, TEACHER)).thenReturn(true);

        assertCode(() -> service.update(TEACHER, 10L, new ExamFolderRequest("Khối 10", 3L)),
                ExamDesignErrorCode.EXAM_FOLDER_TOO_DEEP);
    }

    @Test
    void rename_keeps_parent_and_allows_same_name_for_itself() {
        ExamFolder folder = folder(2L, 1L, "10a1");
        when(folderRepository.findByIdAndTeacherId(2L, TEACHER)).thenReturn(Optional.of(folder));
        when(folderRepository.findByTeacherIdOrderByNameAsc(TEACHER))
                .thenReturn(List.of(folder(1L, null, "Khối 10"), folder));

        ExamFolderResponse response = service.update(TEACHER, 2L, new ExamFolderRequest("10A1", 1L));

        assertThat(response.name()).isEqualTo("10A1");
        assertThat(response.parentId()).isEqualTo(1L);
    }

    @Test
    void delete_refuses_folder_with_active_exams() {
        ExamFolder folder = folder(2L, null, "10A1");
        when(folderRepository.findByIdAndTeacherId(2L, TEACHER)).thenReturn(Optional.of(folder));
        when(folderRepository.findByTeacherIdOrderByNameAsc(TEACHER)).thenReturn(List.of(folder));
        when(examRepository.countByFolderIdAndArchivedAtIsNull(2L)).thenReturn(1L);

        assertCode(() -> service.delete(TEACHER, 2L), ExamDesignErrorCode.EXAM_FOLDER_NOT_EMPTY);
        verify(folderRepository, never()).delete(any());
    }

    @Test
    void delete_refuses_folder_with_subfolders() {
        ExamFolder folder = folder(1L, null, "Khối 10");
        when(folderRepository.findByIdAndTeacherId(1L, TEACHER)).thenReturn(Optional.of(folder));
        when(folderRepository.findByTeacherIdOrderByNameAsc(TEACHER))
                .thenReturn(List.of(folder, folder(2L, 1L, "10A1")));

        assertCode(() -> service.delete(TEACHER, 1L), ExamDesignErrorCode.EXAM_FOLDER_NOT_EMPTY);
    }

    @Test
    void delete_empty_folder_detaches_archived_exams_first() {
        ExamFolder folder = folder(2L, null, "10A1");
        when(folderRepository.findByIdAndTeacherId(2L, TEACHER)).thenReturn(Optional.of(folder));
        when(folderRepository.findByTeacherIdOrderByNameAsc(TEACHER)).thenReturn(List.of(folder));

        service.delete(TEACHER, 2L);

        verify(examRepository).detachArchivedFromFolder(2L);
        verify(folderRepository).delete(folder);
    }

    private static void assertCode(Runnable call, ExamDesignErrorCode code) {
        assertThatThrownBy(call::run)
                .isInstanceOfSatisfying(BusinessException.class, error -> assertThat(error.getErrorCode()).isEqualTo(code));
    }

    private static ExamFolder folder(Long id, Long parentId, String name) {
        ExamFolder folder = ExamFolder.create(TEACHER, parentId, name, NOW);
        ReflectionTestUtils.setField(folder, "id", id);
        return folder;
    }
}
