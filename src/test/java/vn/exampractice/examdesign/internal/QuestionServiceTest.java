package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.core.PropertyReferenceException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import vn.exampractice.examdesign.dto.Difficulty;
import vn.exampractice.examdesign.dto.QuestionType;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.storage.FileKey;
import vn.exampractice.shared.storage.FileStorage;
import vn.exampractice.shared.storage.FileType;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Unit test cho phần nhập nhiều câu và ảnh của câu hỏi trong {@link QuestionService}. */
@ExtendWith(MockitoExtension.class)
class QuestionServiceTest {

    private static final Long TEACHER = 7L;
    private static final Long QUESTION = 3L;
    private static final String IMAGE = "0123456789abcdef0123456789abcdef.svg";

    @Mock
    private QuestionRepository repository;

    @Mock
    private ExamRepository examRepository;

    @Mock
    private FileStorage storage;

    @Mock
    private SubjectService subjectService;

    @InjectMocks
    private QuestionService service;

    @Test
    void create_with_foreign_topic_is_rejected() {
        when(subjectService.findOwnedTopic(TEACHER, 10L))
                .thenThrow(new BusinessException(ExamDesignErrorCode.TOPIC_NOT_FOUND));

        assertThatThrownBy(() -> service.create(TEACHER, classified(10L, Difficulty.KNOW)))
                .isInstanceOfSatisfying(BusinessException.class,
                        error -> assertThat(error.getErrorCode()).isEqualTo(ExamDesignErrorCode.TOPIC_NOT_FOUND));
        verify(repository, never()).save(any());
    }

    @Test
    void create_stores_topic_and_difficulty() {
        when(subjectService.findOwnedTopic(TEACHER, 10L)).thenReturn(SubjectServiceTest.topic(10L, 1L, "Số hữu tỉ"));
        when(repository.save(any())).thenAnswer(call -> call.getArgument(0));

        QuestionResponse created = service.create(TEACHER, classified(10L, Difficulty.UNDERSTAND));

        assertThat(created.topicId()).isEqualTo(10L);
        assertThat(created.difficulty()).isEqualTo(Difficulty.UNDERSTAND);
    }

    @Test
    void classify_sets_given_fields_and_keeps_the_others() {
        Question first = Question.create(TEACHER, "Câu 1", List.of("A", "B"), 0, Instant.EPOCH);
        first.classify(10L, Difficulty.KNOW, Instant.EPOCH);
        Question second = Question.create(TEACHER, "Câu 2", List.of("A", "B"), 0, Instant.EPOCH);
        when(repository.findActiveOwned(eq(TEACHER), any())).thenReturn(List.of(first, second));

        service.classify(TEACHER, new ClassificationRequest(List.of(1L, 2L, 2L), null, Difficulty.APPLY));

        assertThat(first.getTopicId()).isEqualTo(10L);
        assertThat(first.getDifficulty()).isEqualTo(Difficulty.APPLY);
        assertThat(second.getTopicId()).isNull();
        assertThat(second.getDifficulty()).isEqualTo(Difficulty.APPLY);
        verifyNoInteractions(subjectService);
    }

    @Test
    void classify_with_missing_question_changes_nothing() {
        when(subjectService.findOwnedTopic(TEACHER, 10L)).thenReturn(SubjectServiceTest.topic(10L, 1L, "Số hữu tỉ"));
        Question only = Question.create(TEACHER, "Câu 1", List.of("A", "B"), 0, Instant.EPOCH);
        when(repository.findActiveOwned(eq(TEACHER), any())).thenReturn(List.of(only));

        assertThatThrownBy(() -> service.classify(TEACHER, new ClassificationRequest(List.of(1L, 99L), 10L, null)))
                .isInstanceOfSatisfying(BusinessException.class,
                        error -> assertThat(error.getErrorCode()).isEqualTo(ExamDesignErrorCode.QUESTION_NOT_FOUND));
        assertThat(only.getTopicId()).isNull();
    }

    private static QuestionRequest classified(Long topicId, Difficulty difficulty) {
        return new QuestionRequest("Câu hỏi", List.of("A", "B"), 0, null, null, null, null, null, null, topicId,
                difficulty);
    }

    @Test
    void list_passes_filters_to_one_query_newest_first_by_default() {
        when(repository.search(eq(TEACHER), eq("%lập phương%"), eq(QuestionType.SHORT_ANSWER), eq(true),
                eq(4L), eq(12L), eq(Difficulty.APPLY), eq(true), any(Pageable.class))).thenReturn(Page.empty());

        service.list(TEACHER, new QuestionFilter("  lập phương ", QuestionType.SHORT_ANSWER, true, 4L, 12L,
                Difficulty.APPLY, true), PageRequest.of(0, 20));

        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(repository).search(eq(TEACHER), eq("%lập phương%"), eq(QuestionType.SHORT_ANSWER), eq(true),
                eq(4L), eq(12L), eq(Difficulty.APPLY), eq(true), pageable.capture());
        assertThat(pageable.getValue().getSort().getOrderFor("createdAt")).isNotNull();
    }

    @Test
    void list_without_filters_matches_every_question() {
        when(repository.search(eq(TEACHER), eq("%"), isNull(), eq(false), isNull(), isNull(), isNull(), eq(false),
                any(Pageable.class))).thenReturn(Page.empty());

        service.list(TEACHER, new QuestionFilter("   ", null, false), PageRequest.of(0, 20));

        verify(repository).search(eq(TEACHER), eq("%"), isNull(), eq(false), isNull(), isNull(), isNull(), eq(false),
                any(Pageable.class));
    }

    @Test
    void list_sorted_by_unknown_field_fails_before_querying() {
        assertThatThrownBy(() -> service.list(TEACHER, QuestionFilter.NONE,
                PageRequest.of(0, 20, Sort.by("khongCo"))))
                .isInstanceOf(PropertyReferenceException.class);

        verifyNoInteractions(repository);
    }

    @Test
    void contains_pattern_escapes_like_wildcards() {
        assertThat(QuestionService.containsPattern(null)).isEqualTo("%");
        assertThat(QuestionService.containsPattern("50%")).isEqualTo("%50!%%");
        assertThat(QuestionService.containsPattern("a_b!")).isEqualTo("%a!_b!!%");
    }

    @Test
    @SuppressWarnings("unchecked")
    void create_all_saves_every_question_for_the_teacher_in_given_order() {
        when(repository.saveAll(anyList())).thenAnswer(invocation -> invocation.getArgument(0));

        List<QuestionResponse> created = service.createAll(TEACHER, List.of(
                new QuestionRequest("Câu một", List.of("A", "B"), 1, null, null, null, "Giải thích 1"),
                new QuestionRequest("Câu hai", List.of("X", "Y", "Z"), 0, null, null, null, null)));

        ArgumentCaptor<List<Question>> saved = ArgumentCaptor.forClass(List.class);
        verify(repository).saveAll(saved.capture());
        assertThat(saved.getValue()).extracting(Question::getTeacherId).containsOnly(TEACHER);
        assertThat(saved.getValue()).extracting(Question::getCreatedAt).doesNotContainNull().hasSize(2);
        assertThat(created).extracting(QuestionResponse::content).containsExactly("Câu một", "Câu hai");
        assertThat(created).extracting(QuestionResponse::correctOption).containsExactly(1, 0);
        assertThat(created).extracting(QuestionResponse::explanation).containsExactly("Giải thích 1", null);
    }

    @Test
    void one_invalid_question_stops_the_whole_batch_before_saving() {
        List<QuestionRequest> requests = List.of(
                new QuestionRequest("Câu đúng", List.of("A", "B"), 0, null, null, null, null),
                new QuestionRequest("Câu sai", List.of("A", "B"), 5, null, null, null, null));

        assertThatThrownBy(() -> service.createAll(TEACHER, requests)).isInstanceOf(IllegalArgumentException.class);

        verify(repository, never()).saveAll(anyList());
    }

    @Test
    void create_short_answer_question_from_request() {
        when(repository.save(any(Question.class))).thenAnswer(invocation -> invocation.getArgument(0));

        QuestionResponse created = service.create(TEACHER, new QuestionRequest("Thủ đô?", null, null, null,
                QuestionType.SHORT_ANSWER, List.of("Hà Nội", "Ha Noi"), "  Hà Nội là thủ đô Việt Nam  "));

        assertThat(created.type()).isEqualTo(QuestionType.SHORT_ANSWER);
        assertThat(created.acceptedAnswers()).containsExactly("Hà Nội", "Ha Noi");
        assertThat(created.options()).isEmpty();
        assertThat(created.correctOption()).isNull();
        assertThat(created.explanation()).isEqualTo("Hà Nội là thủ đô Việt Nam");
    }

    @Test
    void create_attaches_uploaded_image_and_returns_its_url() {
        when(storage.exists(new FileKey(IMAGE, FileType.SVG))).thenReturn(true);
        when(repository.save(any(Question.class))).thenAnswer(invocation -> invocation.getArgument(0));

        QuestionResponse created = service.create(TEACHER, new QuestionRequest("Hình 2", List.of("A", "B"), 0, IMAGE, null, null, null));

        assertThat(created.imageKey()).isEqualTo(IMAGE);
        assertThat(created.imageUrl()).isEqualTo("/api/files/" + IMAGE);
    }

    @Test
    void question_without_image_does_not_touch_storage() {
        when(repository.save(any(Question.class))).thenAnswer(invocation -> invocation.getArgument(0));

        QuestionResponse created = service.create(TEACHER, new QuestionRequest("Câu", List.of("A", "B"), 0, " ", null, null, "   "));

        assertThat(created.imageKey()).isNull();
        assertThat(created.imageUrl()).isNull();
        assertThat(created.explanation()).isNull();
        verifyNoInteractions(storage);
    }

    @Test
    void image_that_was_not_uploaded_is_rejected_before_saving() {
        when(storage.exists(any())).thenReturn(false);

        assertThatThrownBy(() -> service.create(TEACHER, new QuestionRequest("Câu", List.of("A", "B"), 0, IMAGE, null, null, null)))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ExamDesignErrorCode.IMAGE_NOT_FOUND));
        verify(repository, never()).save(any());
    }

    /** Key sai dạng (ví dụ trỏ ra ngoài thư mục lưu) bị từ chối mà không cần hỏi FileStorage. */
    @Test
    void malformed_image_key_is_rejected() {
        assertThatThrownBy(() -> service.create(TEACHER,
                new QuestionRequest("Câu", List.of("A", "B"), 0, "../../etc/passwd", null, null, null)))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ExamDesignErrorCode.IMAGE_NOT_FOUND));
        verifyNoInteractions(storage);
    }

    @Test
    void update_without_image_key_removes_image() {
        Question question = Question.create(TEACHER, "Câu", List.of("A", "B"), 0, Instant.EPOCH);
        question.changeImage(IMAGE, Instant.EPOCH);
        when(repository.findByIdAndTeacherIdAndArchivedAtIsNull(QUESTION, TEACHER)).thenReturn(Optional.of(question));

        QuestionResponse updated = service.update(TEACHER, QUESTION,
                new QuestionRequest("Câu đã sửa", List.of("A", "B"), 1, null, null, null, "Lời giải mới"));

        assertThat(updated.imageKey()).isNull();
        assertThat(question.getImageKey()).isNull();
        assertThat(updated.explanation()).isEqualTo("Lời giải mới");
        assertThat(question.getExplanation()).isEqualTo("Lời giải mới");
    }
}
