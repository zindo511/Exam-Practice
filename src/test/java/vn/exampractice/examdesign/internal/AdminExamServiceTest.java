package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import vn.exampractice.identity.IdentityApi;
import vn.exampractice.identity.dto.UserSummary;
import vn.exampractice.shared.error.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Unit test cho {@link AdminExamService}: admin xem đề của mọi giáo viên (ADR-0030). */
@ExtendWith(MockitoExtension.class)
class AdminExamServiceTest {

    private static final Pageable NEWEST_FIRST = PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "createdAt"));

    @Mock
    private ExamRepository examRepository;

    @Mock
    private QuestionRepository questionRepository;

    @Mock
    private ExamService examService;

    @Mock
    private IdentityApi identityApi;

    @InjectMocks
    private AdminExamService service;

    @Test
    void list_adds_teacher_name_and_question_count() {
        Exam exam = Exam.create(9L, 1L, "Đề giữa kỳ", 45, Instant.now());
        when(examRepository.searchAll(9L, "%giữa%", NEWEST_FIRST))
                .thenReturn(new PageImpl<>(List.of(exam), NEWEST_FIRST, 1));
        // Đề chưa lưu nên ID rỗng; Map.of() không cho tra khóa rỗng.
        when(examService.countQuestions(anyList())).thenReturn(new java.util.HashMap<>());
        when(identityApi.findUsers(List.of(9L))).thenReturn(Map.of(9L, new UserSummary(9L, "gv", "Trần Bình")));

        AdminExamResponse row = service.list(9L, " Giữa ", PageRequest.of(0, 20)).content().getFirst();

        assertThat(row.title()).isEqualTo("Đề giữa kỳ");
        assertThat(row.teacherName()).isEqualTo("Trần Bình");
        assertThat(row.questionCount()).isZero();
    }

    @Test
    void empty_page_does_not_call_identity() {
        when(examRepository.searchAll(null, "%", NEWEST_FIRST)).thenReturn(new PageImpl<>(List.of()));
        when(examService.countQuestions(List.of())).thenReturn(Map.of());

        assertThat(service.list(null, "", PageRequest.of(0, 20)).content()).isEmpty();
        verifyNoInteractions(identityApi);
    }

    @Test
    void archived_or_missing_exam_is_404() {
        when(examRepository.findByIdAndArchivedAtIsNull(5L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.get(5L)).isInstanceOfSatisfying(BusinessException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(ExamDesignErrorCode.EXAM_NOT_FOUND));
    }

    @Test
    void stats_count_active_exams_and_questions() {
        when(examRepository.countByArchivedAtIsNull()).thenReturn(12L);
        when(questionRepository.countByArchivedAtIsNull()).thenReturn(340L);

        assertThat(service.stats()).isEqualTo(new ExamDesignStatsResponse(12, 340));
    }
}
