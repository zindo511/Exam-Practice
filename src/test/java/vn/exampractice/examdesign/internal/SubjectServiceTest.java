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

/** Luật cây môn › chuyên đề của {@link SubjectService} (ADR-0035). */
@ExtendWith(MockitoExtension.class)
class SubjectServiceTest {

    private static final Long TEACHER = 7L;
    private static final Instant NOW = Instant.parse("2026-12-20T08:00:00Z");

    @Mock
    private SubjectRepository subjectRepository;

    @Mock
    private TopicRepository topicRepository;

    @Mock
    private QuestionRepository questionRepository;

    @InjectMocks
    private SubjectService service;

    @Test
    void list_groups_topics_under_subjects_with_question_counts() {
        when(subjectRepository.findByTeacherIdOrderByNameAsc(TEACHER))
                .thenReturn(List.of(subject(1L, "Toán 7"), subject(2L, "Vật lý 12")));
        when(topicRepository.findBySubjectIdInOrderByNameAsc(List.of(1L, 2L)))
                .thenReturn(List.of(topic(10L, 1L, "Số hữu tỉ"), topic(11L, 1L, "Số thực")));
        when(questionRepository.countByTopic(TEACHER)).thenReturn(List.of(count(10L, 5)));

        List<SubjectResponse> subjects = service.list(TEACHER);

        assertThat(subjects).extracting(SubjectResponse::name).containsExactly("Toán 7", "Vật lý 12");
        assertThat(subjects.getFirst().topics()).extracting(TopicResponse::name, TopicResponse::questionCount)
                .containsExactly(org.assertj.core.groups.Tuple.tuple("Số hữu tỉ", 5L),
                        org.assertj.core.groups.Tuple.tuple("Số thực", 0L));
        assertThat(subjects.get(1).topics()).isEmpty();
    }

    @Test
    void create_subject_trims_name() {
        when(subjectRepository.findByTeacherIdOrderByNameAsc(TEACHER)).thenReturn(List.of());
        when(subjectRepository.save(any())).thenAnswer(call -> call.getArgument(0));

        SubjectResponse created = service.createSubject(TEACHER, new NameRequest("  Toán 7 "));

        assertThat(created.name()).isEqualTo("Toán 7");
        assertThat(created.topics()).isEmpty();
    }

    @Test
    void create_subject_rejects_same_name_ignoring_case() {
        when(subjectRepository.findByTeacherIdOrderByNameAsc(TEACHER)).thenReturn(List.of(subject(1L, "Toán 7")));

        assertCode(() -> service.createSubject(TEACHER, new NameRequest("TOÁN 7")),
                ExamDesignErrorCode.SUBJECT_NAME_TAKEN);
        verify(subjectRepository, never()).save(any());
    }

    @Test
    void rename_subject_keeps_own_name() {
        Subject math = subject(1L, "Toán 7");
        when(subjectRepository.findByIdAndTeacherId(1L, TEACHER)).thenReturn(Optional.of(math));
        when(subjectRepository.findByTeacherIdOrderByNameAsc(TEACHER)).thenReturn(List.of(math));

        SubjectResponse renamed = service.renameSubject(TEACHER, 1L, new NameRequest("toán 7"));

        assertThat(renamed.name()).isEqualTo("toán 7");
    }

    @Test
    void delete_subject_with_topics_is_rejected() {
        when(subjectRepository.findByIdAndTeacherId(1L, TEACHER)).thenReturn(Optional.of(subject(1L, "Toán 7")));
        when(topicRepository.existsBySubjectId(1L)).thenReturn(true);

        assertCode(() -> service.deleteSubject(TEACHER, 1L), ExamDesignErrorCode.SUBJECT_NOT_EMPTY);
        verify(subjectRepository, never()).delete(any());
    }

    @Test
    void create_topic_in_foreign_subject_is_not_found() {
        when(subjectRepository.findByIdAndTeacherId(9L, TEACHER)).thenReturn(Optional.empty());

        assertCode(() -> service.createTopic(TEACHER, 9L, new NameRequest("Số hữu tỉ")),
                ExamDesignErrorCode.SUBJECT_NOT_FOUND);
    }

    @Test
    void create_topic_rejects_same_name_in_subject() {
        when(subjectRepository.findByIdAndTeacherId(1L, TEACHER)).thenReturn(Optional.of(subject(1L, "Toán 7")));
        when(topicRepository.findBySubjectId(1L)).thenReturn(List.of(topic(10L, 1L, "Số hữu tỉ")));

        assertCode(() -> service.createTopic(TEACHER, 1L, new NameRequest(" số hữu tỉ ")),
                ExamDesignErrorCode.TOPIC_NAME_TAKEN);
    }

    @Test
    void delete_topic_with_active_questions_is_rejected() {
        when(topicRepository.findOwned(10L, TEACHER)).thenReturn(Optional.of(topic(10L, 1L, "Số hữu tỉ")));
        when(questionRepository.countByTopicIdAndArchivedAtIsNull(10L)).thenReturn(3L);

        assertCode(() -> service.deleteTopic(TEACHER, 10L), ExamDesignErrorCode.TOPIC_NOT_EMPTY);
        verify(topicRepository, never()).delete(any());
    }

    @Test
    void delete_empty_topic_detaches_archived_questions_first() {
        Topic topic = topic(10L, 1L, "Số hữu tỉ");
        when(topicRepository.findOwned(10L, TEACHER)).thenReturn(Optional.of(topic));
        when(questionRepository.countByTopicIdAndArchivedAtIsNull(10L)).thenReturn(0L);

        service.deleteTopic(TEACHER, 10L);

        verify(questionRepository).detachArchivedFromTopic(10L);
        verify(topicRepository).delete(topic);
    }

    @Test
    void foreign_topic_is_not_found() {
        when(topicRepository.findOwned(10L, TEACHER)).thenReturn(Optional.empty());

        assertCode(() -> service.findOwnedTopic(TEACHER, 10L), ExamDesignErrorCode.TOPIC_NOT_FOUND);
    }

    static Subject subject(Long id, String name) {
        Subject subject = Subject.create(TEACHER, name, NOW);
        ReflectionTestUtils.setField(subject, "id", id);
        return subject;
    }

    static Topic topic(Long id, Long subjectId, String name) {
        Topic topic = Topic.create(subjectId, name, NOW);
        ReflectionTestUtils.setField(topic, "id", id);
        return topic;
    }

    private static QuestionRepository.TopicCount count(Long topicId, long count) {
        return new QuestionRepository.TopicCount() {
            @Override
            public Long getTopicId() {
                return topicId;
            }

            @Override
            public long getCount() {
                return count;
            }
        };
    }

    private static void assertCode(org.assertj.core.api.ThrowableAssert.ThrowingCallable call,
                                   ExamDesignErrorCode code) {
        assertThatThrownBy(call).isInstanceOfSatisfying(BusinessException.class,
                error -> assertThat(error.getErrorCode()).isEqualTo(code));
    }
}
