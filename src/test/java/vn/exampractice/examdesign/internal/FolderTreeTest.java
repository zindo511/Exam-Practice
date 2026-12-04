package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;

/** Các câu hỏi trên cây thư mục: cấp, chiều cao, vòng lặp, trùng tên cùng cha (ADR-0028). */
class FolderTreeTest {

    private static final Instant NOW = Instant.parse("2026-12-05T08:00:00Z");

    // Khối 10 (1) › 10A1 (2) › Học kỳ 1 (3); Khối 11 (4)
    private final FolderTree tree = new FolderTree(List.of(
            folder(1L, null, "Khối 10"),
            folder(2L, 1L, "10A1"),
            folder(3L, 2L, "Học kỳ 1"),
            folder(4L, null, "Khối 11")));

    @Test
    void depth_counts_from_root() {
        assertThat(tree.depthOf(null)).isZero();
        assertThat(tree.depthOf(1L)).isEqualTo(1);
        assertThat(tree.depthOf(3L)).isEqualTo(3);
    }

    @Test
    void height_includes_the_folder_itself() {
        assertThat(tree.heightOf(1L)).isEqualTo(3);
        assertThat(tree.heightOf(3L)).isEqualTo(1);
        assertThat(tree.heightOf(4L)).isEqualTo(1);
    }

    @Test
    void detects_moving_into_self_or_descendant() {
        assertThat(tree.isSelfOrDescendant(1L, 1L)).isTrue();
        assertThat(tree.isSelfOrDescendant(3L, 1L)).isTrue();
        assertThat(tree.isSelfOrDescendant(4L, 1L)).isFalse();
        assertThat(tree.isSelfOrDescendant(null, 1L)).isFalse();
    }

    @Test
    void name_is_taken_only_among_siblings_ignoring_case() {
        assertThat(tree.nameTaken(null, "khối 10", null)).isTrue();
        assertThat(tree.nameTaken(1L, "Khối 10", null)).isFalse();
        assertThat(tree.nameTaken(1L, "10a1", 2L)).isFalse();
        assertThat(tree.nameTaken(1L, "10a1", null)).isTrue();
    }

    @Test
    void knows_which_folders_have_children() {
        assertThat(tree.hasChildren(2L)).isTrue();
        assertThat(tree.hasChildren(3L)).isFalse();
    }

    private static ExamFolder folder(Long id, Long parentId, String name) {
        ExamFolder folder = ExamFolder.create(7L, parentId, name, NOW);
        ReflectionTestUtils.setField(folder, "id", id);
        return folder;
    }
}
