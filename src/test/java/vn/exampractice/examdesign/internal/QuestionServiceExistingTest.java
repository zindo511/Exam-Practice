package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Unit test cho phần tìm câu trùng trước khi nhập nhiều câu ({@link QuestionService#findExisting}). */
@ExtendWith(MockitoExtension.class)
class QuestionServiceExistingTest {

    private static final Long TEACHER = 7L;

    @Mock
    private QuestionRepository repository;

    @Mock
    private ExamRepository examRepository;

    @InjectMocks
    private QuestionService service;

    @Test
    void looks_up_trimmed_lower_case_contents_once_each() {
        Question existing = Question.create(TEACHER, "Số mặt của hình lập phương?", List.of("4", "6"), 1, Instant.EPOCH);
        when(repository.findActiveByLowerContent(TEACHER, List.of("số mặt của hình lập phương?", "câu mới")))
                .thenReturn(List.of(existing));

        List<QuestionResponse> found = service.findExisting(TEACHER,
                List.of("  Số mặt của HÌNH lập phương?  ", "Câu mới", "số mặt của hình lập phương?"));

        assertThat(found).extracting(QuestionResponse::content).containsExactly("Số mặt của hình lập phương?");
        verify(repository).findActiveByLowerContent(TEACHER, List.of("số mặt của hình lập phương?", "câu mới"));
    }

    @Test
    void blank_contents_do_not_query_database() {
        assertThat(service.findExisting(TEACHER, List.of(" ", ""))).isEmpty();

        verifyNoInteractions(repository);
    }
}
