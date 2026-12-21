package vn.exampractice.examination.internal;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import vn.exampractice.shared.web.PageResponse;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.withSettings;
import static vn.exampractice.examination.internal.Grading.AnswerKey.choice;

/** Unit test cho hai tab của "Kỳ thi của tôi" ({@link StudentSessionService#mySessions}). */
@ExtendWith(MockitoExtension.class)
class StudentSessionServiceMySessionsTest {

    private static final long STUDENT = 11L;
    private static final long SESSION = 7L;
    private static final Instant START = Instant.parse("2026-11-25T08:00:00Z");
    private static final Grading GRADING = new Grading(Map.of(1L, choice(0), 2L, choice(1)), 10);
    private static final Pageable FIRST_PAGE = PageRequest.of(0, 20);
    private static final Pageable EARLIEST_FIRST = PageRequest.of(0, 20,
            Sort.by(Sort.Order.asc("startAt"), Sort.Order.asc("id")));
    private static final Pageable LATEST_FIRST = PageRequest.of(0, 20,
            Sort.by(Sort.Order.desc("startAt"), Sort.Order.desc("id")));

    @Mock
    private ExamSessionRepository sessionRepository;

    @Mock
    private SessionParticipantRepository participantRepository;

    @Mock
    private AttemptRepository attemptRepository;

    @Mock
    private JoinFailureRepository failureRepository;

    @Mock
    private JoinFailureRecorder failureRecorder;

    @Mock
    private SessionClassrooms sessionClassrooms;

    @InjectMocks
    private StudentSessionService service;

    @Test
    void upcoming_tab_lists_earliest_start_first() {
        when(sessionRepository.findUpcomingFor(STUDENT, Set.of(), null, EARLIEST_FIRST)).thenReturn(Page.empty(EARLIEST_FIRST));

        PageResponse<MySessionResponse> response = service.mySessions(STUDENT, MySessionScope.UPCOMING, null, FIRST_PAGE);

        assertThat(response.content()).isEmpty();
        verifyNoInteractions(attemptRepository);
    }

    @Test
    void past_tab_lists_latest_start_first_with_score_and_end_time() {
        ExamSession session = session(ResultVisibility.SCORE);
        when(sessionRepository.findPastFor(STUDENT, Set.of(), null, LATEST_FIRST))
                .thenReturn(new PageImpl<>(List.of(session), LATEST_FIRST, 1));
        when(attemptRepository.findByStudentIdAndSessionIdIn(STUDENT, List.of(SESSION)))
                .thenReturn(List.of(submittedAttempt()));

        PageResponse<MySessionResponse> response = service.mySessions(STUDENT, MySessionScope.PAST, null, FIRST_PAGE);

        MySessionResponse row = response.content().getFirst();
        assertThat(row.attemptStatus()).isEqualTo(AttemptStatus.SUBMITTED);
        assertThat(row.submittedAt()).isEqualTo(START.plusSeconds(120));
        assertThat(row.correctCount()).isEqualTo(1);
        assertThat(row.score()).isEqualByComparingTo(new BigDecimal("5.00"));
    }

    @Test
    void past_tab_hides_score_when_session_hides_it_but_keeps_end_time() {
        ExamSession session = session(ResultVisibility.HIDDEN);
        when(sessionRepository.findPastFor(STUDENT, Set.of(), null, LATEST_FIRST))
                .thenReturn(new PageImpl<>(List.of(session), LATEST_FIRST, 1));
        when(attemptRepository.findByStudentIdAndSessionIdIn(STUDENT, List.of(SESSION)))
                .thenReturn(List.of(submittedAttempt()));

        MySessionResponse row = service.mySessions(STUDENT, MySessionScope.PAST, null, FIRST_PAGE).content().getFirst();

        assertThat(row.submittedAt()).isEqualTo(START.plusSeconds(120));
        assertThat(row.correctCount()).isNull();
        assertThat(row.score()).isNull();
    }

    @Test
    void no_scope_lists_every_joined_session() {
        when(sessionRepository.findVisibleTo(STUDENT, Set.of(), null, LATEST_FIRST)).thenReturn(Page.empty(LATEST_FIRST));

        service.mySessions(STUDENT, null, null, FIRST_PAGE);

        verify(sessionRepository).findVisibleTo(STUDENT, Set.of(), null, LATEST_FIRST);
    }

    @Test
    void keeps_sort_chosen_by_client() {
        Pageable byTitle = PageRequest.of(1, 10, Sort.by("title"));
        when(sessionRepository.findPastFor(STUDENT, Set.of(), null, byTitle)).thenReturn(Page.empty(byTitle));

        service.mySessions(STUDENT, MySessionScope.PAST, null, byTitle);

        verify(sessionRepository).findPastFor(STUDENT, Set.of(), null, byTitle);
    }

    /** Trả lời đúng câu 1, bỏ trống câu 2, rồi nộp: 1/2 câu, 5 điểm. */
    private static Attempt submittedAttempt() {
        Attempt attempt = Attempt.start(SESSION, STUDENT, 1, 30, START.plus(Duration.ofHours(2)), START);
        attempt.saveAnswer(1L, 0, START.plusSeconds(60));
        attempt.submit(GRADING, START.plusSeconds(120));
        return attempt;
    }

    /** Dùng mock vì ID của kỳ thi chỉ có sau khi lưu vào database. */
    private static ExamSession session(ResultVisibility visibility) {
        ExamSession session = mock(ExamSession.class, withSettings().strictness(Strictness.LENIENT));
        when(session.getId()).thenReturn(SESSION);
        when(session.getTitle()).thenReturn("Kiểm tra 15 phút");
        when(session.getStatus()).thenReturn(SessionStatus.CLOSED);
        when(session.getResultVisibility()).thenReturn(visibility);
        when(session.getMaxScore()).thenReturn(10);
        return session;
    }
}
