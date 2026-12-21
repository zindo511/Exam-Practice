package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import vn.exampractice.examdesign.dto.Difficulty;
import vn.exampractice.examdesign.dto.QuestionType;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Bốc câu theo ma trận của {@link AutoPickService} (ADR-0035). */
@ExtendWith(MockitoExtension.class)
class AutoPickServiceTest {

    private static final Long TEACHER = 7L;
    private static final Long EXAM = 5L;
    private static final Instant NOW = Instant.parse("2026-12-20T08:00:00Z");

    @Mock
    private ExamRepository examRepository;

    @Mock
    private QuestionRepository questionRepository;

    @Mock
    private SubjectService subjectService;

    @InjectMocks
    private AutoPickService service;

    @Test
    void picks_count_questions_skipping_excluded_and_earlier_rules() {
        examExists();
        topic(10L, "Số hữu tỉ");
        when(questionRepository.findPickableIds(TEACHER, 10L, Difficulty.KNOW, null)).thenReturn(List.of(1L, 2L, 3L));
        when(questionRepository.findPickableIds(TEACHER, 10L, null, null)).thenReturn(List.of(1L, 2L, 3L, 4L));
        when(questionRepository.findAllById(any())).thenAnswer(call -> questions(call.getArgument(0)));

        List<QuestionResponse> picked = service.pick(TEACHER, EXAM, new AutoPickRequest(List.of(
                new AutoPickRequest.Rule(10L, Difficulty.KNOW, null, 2),
                new AutoPickRequest.Rule(10L, null, null, 1)), List.of(3L)));

        List<Long> ids = picked.stream().map(QuestionResponse::id).toList();
        assertThat(ids).hasSize(3).doesNotHaveDuplicates().doesNotContain(3L);
        assertThat(ids.subList(0, 2)).isSubsetOf(1L, 2L);
        assertThat(ids.get(2)).isEqualTo(4L);
    }

    @Test
    void not_enough_questions_reports_every_short_rule_and_picks_nothing() {
        examExists();
        topic(10L, "Số hữu tỉ");
        topic(11L, "Số thực");
        when(questionRepository.findPickableIds(TEACHER, 10L, Difficulty.APPLY, QuestionType.SINGLE_CHOICE))
                .thenReturn(List.of(1L));
        when(questionRepository.findPickableIds(TEACHER, 11L, null, null)).thenReturn(List.of(5L, 6L));

        assertThatThrownBy(() -> service.pick(TEACHER, EXAM, new AutoPickRequest(List.of(
                new AutoPickRequest.Rule(10L, Difficulty.APPLY, QuestionType.SINGLE_CHOICE, 3),
                new AutoPickRequest.Rule(11L, null, null, 2)), List.of(6L))))
                .isInstanceOfSatisfying(BusinessException.class, error -> {
                    assertThat(error.getErrorCode()).isEqualTo(ExamDesignErrorCode.AUTO_PICK_NOT_ENOUGH);
                    assertThat(error.getMessage()).isEqualTo("Không đủ câu: Số hữu tỉ, Vận dụng, trắc nghiệm: cần 3, "
                            + "chỉ có 1; Số thực: cần 2, chỉ có 1");
                });
        verify(questionRepository, never()).findAllById(any());
    }

    @Test
    void foreign_exam_is_not_found() {
        when(examRepository.findByIdAndTeacherIdAndArchivedAtIsNull(EXAM, TEACHER)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.pick(TEACHER, EXAM, new AutoPickRequest(
                List.of(new AutoPickRequest.Rule(10L, null, null, 1)), null)))
                .isInstanceOfSatisfying(BusinessException.class,
                        error -> assertThat(error.getErrorCode()).isEqualTo(ExamDesignErrorCode.EXAM_NOT_FOUND));
    }

    @Test
    void request_limits_total_to_exam_size() {
        AutoPickRequest tooMany = new AutoPickRequest(List.of(new AutoPickRequest.Rule(10L, null, null, 60),
                new AutoPickRequest.Rule(11L, null, null, 30)), List.of(1L, 2L, 3L, 4L, 5L, 6L, 7L, 8L, 9L, 10L, 11L));

        assertThat(tooMany.isWithinExamLimit()).isFalse();
        assertThat(new AutoPickRequest(List.of(new AutoPickRequest.Rule(10L, null, null, 100)), null)
                .isWithinExamLimit()).isTrue();
    }

    private void examExists() {
        when(examRepository.findByIdAndTeacherIdAndArchivedAtIsNull(EXAM, TEACHER))
                .thenReturn(Optional.of(mock(Exam.class)));
    }

    private void topic(Long id, String name) {
        when(subjectService.findOwnedTopic(TEACHER, id)).thenReturn(SubjectServiceTest.topic(id, 1L, name));
    }

    private static List<Question> questions(Iterable<Long> ids) {
        List<Question> questions = new java.util.ArrayList<>();
        for (Long id : ids) {
            Question question = Question.create(TEACHER, "Câu " + id, List.of("A", "B"), 0, NOW);
            ReflectionTestUtils.setField(question, "id", id);
            questions.add(question);
        }
        return questions;
    }
}
