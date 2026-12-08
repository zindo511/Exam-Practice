package vn.exampractice.examination.internal;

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
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Unit test cho {@link AdminSessionService}: admin xem kỳ thi của mọi giáo viên (ADR-0030). */
@ExtendWith(MockitoExtension.class)
class AdminSessionServiceTest {

    private static final Pageable DEFAULT_ORDER = PageRequest.of(0, 20,
            Sort.by(Sort.Order.desc("startAt"), Sort.Order.desc("id")));

    @Mock
    private ExamSessionRepository repository;

    @Mock
    private SessionParticipantRepository participantRepository;

    @Mock
    private AttemptRepository attemptRepository;

    @Mock
    private IdentityApi identityApi;

    @InjectMocks
    private AdminSessionService service;

    @Test
    void list_adds_teacher_name_and_counts_for_whole_page() {
        ExamSession session = session(3L, 9L);
        when(repository.searchAll(9L, SessionStatus.OPEN, "%abc%", DEFAULT_ORDER))
                .thenReturn(new PageImpl<>(List.of(session), DEFAULT_ORDER, 1));
        when(participantRepository.countBySessionIds(List.of(3L))).thenReturn(List.of(count(3L, 25)));
        when(attemptRepository.countFinishedBySessionIds(List.of(3L))).thenReturn(List.of(count(3L, 20)));
        when(identityApi.findUsers(List.of(9L))).thenReturn(Map.of(9L, new UserSummary(9L, "gv", "Trần Bình")));

        var page = service.list(9L, SessionStatus.OPEN, " ABC ", PageRequest.of(0, 20));

        AdminSessionResponse row = page.content().getFirst();
        assertThat(row.teacherName()).isEqualTo("Trần Bình");
        assertThat(row.participantCount()).isEqualTo(25);
        assertThat(row.finishedCount()).isEqualTo(20);
    }

    @Test
    void empty_page_asks_nothing_else() {
        when(repository.searchAll(null, null, "%", DEFAULT_ORDER)).thenReturn(new PageImpl<>(List.of()));

        assertThat(service.list(null, null, null, PageRequest.of(0, 20)).content()).isEmpty();
        verifyNoInteractions(participantRepository, attemptRepository, identityApi);
    }

    @Test
    void get_any_teachers_session_or_404() {
        ExamSession session = session(3L, 9L);
        when(repository.findById(3L)).thenReturn(Optional.of(session));
        when(identityApi.findUsers(List.of(9L))).thenReturn(Map.of());

        assertThat(service.get(3L).teacherName()).isNull();

        when(repository.findById(4L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.get(4L)).isInstanceOfSatisfying(BusinessException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(ExaminationErrorCode.SESSION_NOT_FOUND));
    }

    @Test
    void stats_count_by_status() {
        when(repository.countByStatus(SessionStatus.SCHEDULED)).thenReturn(2L);
        when(repository.countByStatus(SessionStatus.OPEN)).thenReturn(1L);
        when(repository.countByStatus(SessionStatus.CLOSED)).thenReturn(7L);
        when(repository.countByStatus(SessionStatus.CANCELLED)).thenReturn(0L);

        assertThat(service.stats()).isEqualTo(new SessionStatsResponse(2, 1, 7, 0));
    }

    private static ExamSession session(long id, long teacherId) {
        ExamSession session = mock(ExamSession.class);
        when(session.getId()).thenReturn(id);
        when(session.getTeacherId()).thenReturn(teacherId);
        return session;
    }

    private static SessionParticipantRepository.SessionCount count(long sessionId, long total) {
        return new SessionParticipantRepository.SessionCount() {
            @Override
            public Long getSessionId() {
                return sessionId;
            }

            @Override
            public long getTotal() {
                return total;
            }
        };
    }
}
