package vn.exampractice.examdesign.internal;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Unit test cho phần nhập nhiều câu của {@link QuestionService}. */
@ExtendWith(MockitoExtension.class)
class QuestionServiceTest {

    private static final Long TEACHER = 7L;

    @Mock
    private QuestionRepository repository;

    @Mock
    private ExamRepository examRepository;

    @InjectMocks
    private QuestionService service;

    @Test
    @SuppressWarnings("unchecked")
    void create_all_saves_every_question_for_the_teacher_in_given_order() {
        when(repository.saveAll(anyList())).thenAnswer(invocation -> invocation.getArgument(0));

        List<QuestionResponse> created = service.createAll(TEACHER, List.of(
                new QuestionRequest("Câu một", List.of("A", "B"), 1),
                new QuestionRequest("Câu hai", List.of("X", "Y", "Z"), 0)));

        ArgumentCaptor<List<Question>> saved = ArgumentCaptor.forClass(List.class);
        verify(repository).saveAll(saved.capture());
        assertThat(saved.getValue()).extracting(Question::getTeacherId).containsOnly(TEACHER);
        assertThat(saved.getValue()).extracting(Question::getCreatedAt).doesNotContainNull().hasSize(2);
        assertThat(created).extracting(QuestionResponse::content).containsExactly("Câu một", "Câu hai");
        assertThat(created).extracting(QuestionResponse::correctOption).containsExactly(1, 0);
    }

    @Test
    void one_invalid_question_stops_the_whole_batch_before_saving() {
        List<QuestionRequest> requests = List.of(
                new QuestionRequest("Câu đúng", List.of("A", "B"), 0),
                new QuestionRequest("Câu sai", List.of("A", "B"), 5));

        assertThatThrownBy(() -> service.createAll(TEACHER, requests)).isInstanceOf(IllegalArgumentException.class);

        verify(repository, never()).saveAll(anyList());
    }
}
