package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.quality.Strictness;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.withSettings;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Unit test cho phần đánh dấu câu trùng trước khi nhập nhiều câu ({@link QuestionService#findDuplicates}). */
@ExtendWith(MockitoExtension.class)
class QuestionServiceDuplicateTest {

    private static final Long TEACHER = 7L;
    private static final List<String> CUBE = List.of("4", "6", "8", "12");

    @Mock
    private QuestionRepository repository;

    @Mock
    private ExamRepository examRepository;

    @InjectMocks
    private QuestionService service;

    @Test
    void same_content_and_options_in_any_order_is_duplicate_of_bank_question() {
        Question existing = saved(60L, "Số mặt của hình lập phương?", CUBE);
        when(repository.findActiveByLowerContent(eq(TEACHER), anyCollection())).thenReturn(List.of(existing));

        List<DuplicateResponse> duplicates = service.findDuplicates(TEACHER, List.of(
                item("  số mặt của HÌNH   lập phương? ", List.of("12", "8", "6", "4")),
                item("Câu mới", CUBE)));

        assertThat(duplicates).hasSize(1);
        assertThat(duplicates.get(0).index()).isZero();
        assertThat(duplicates.get(0).existing().id()).isEqualTo(60L);
        assertThat(duplicates.get(0).duplicateOf()).isNull();
        verify(repository).findActiveByLowerContent(TEACHER,
                List.of("số mặt của hình   lập phương?", "câu mới"));
    }

    /** Cùng đề bài nhưng khác lựa chọn thì không trùng, kể cả với nhau trong cùng đoạn dán. */
    @Test
    void same_content_with_different_options_is_not_duplicate() {
        Question existing = saved(1L, "Tính giá trị biểu thức sau:", List.of("$1 + 1$", "$2 + 2$"));
        when(repository.findActiveByLowerContent(eq(TEACHER), anyCollection())).thenReturn(List.of(existing));

        List<DuplicateResponse> duplicates = service.findDuplicates(TEACHER, List.of(
                item("Tính giá trị biểu thức sau:", List.of("$3 + 3$", "$4 + 4$")),
                item("Tính giá trị biểu thức sau:", List.of("$5 + 5$", "$6 + 6$"))));

        assertThat(duplicates).isEmpty();
    }

    @Test
    void repeated_question_in_request_points_to_first_occurrence() {
        when(repository.findActiveByLowerContent(eq(TEACHER), anyCollection())).thenReturn(List.of());

        List<DuplicateResponse> duplicates = service.findDuplicates(TEACHER, List.of(
                item("Câu một", List.of("A", "B")),
                item("Câu hai", List.of("A", "B")),
                item("câu một", List.of("b", "a")),
                item("Câu một", List.of("A", "C"))));

        assertThat(duplicates).containsExactly(new DuplicateResponse(2, null, 0));
    }

    @Test
    void blank_contents_are_skipped_without_querying_database() {
        assertThat(service.findDuplicates(TEACHER, List.of(item(" ", List.of()), item("", List.of())))).isEmpty();

        verifyNoInteractions(repository);
    }

    /** Lựa chọn trống chữ là lựa chọn chỉ có hình (ADR-0036): không so được hình nên không báo trùng. */
    @Test
    void question_with_image_only_option_is_never_duplicate() {
        when(repository.findActiveByLowerContent(eq(TEACHER), anyCollection())).thenReturn(List.of());

        List<DuplicateResponse> duplicates = service.findDuplicates(TEACHER, List.of(
                item("Hình nào là đồ thị?", List.of("", "")),
                item("Hình nào là đồ thị?", List.of("", ""))));

        assertThat(duplicates).isEmpty();
    }

    private static DuplicateCheckRequest.Item item(String content, List<String> options) {
        return new DuplicateCheckRequest.Item(content, options);
    }

    /** Câu có sẵn trong ngân hàng; dùng mock vì chỉ database mới sinh ID. */
    private static Question saved(Long id, String content, List<String> options) {
        Question question = mock(Question.class, withSettings().strictness(Strictness.LENIENT));
        when(question.getId()).thenReturn(id);
        when(question.getContent()).thenReturn(content);
        when(question.getOptions()).thenReturn(options);
        when(question.getCreatedAt()).thenReturn(Instant.EPOCH);
        when(question.getUpdatedAt()).thenReturn(Instant.EPOCH);
        return question;
    }
}
