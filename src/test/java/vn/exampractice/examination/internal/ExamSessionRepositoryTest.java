package vn.exampractice.examination.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.exampractice.TestcontainersConfiguration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Kiểm tra {@link ExamSession} và bản chụp câu hỏi lưu và đọc lại đúng trên PostgreSQL thật
 * (ADR-0014).
 */
@DataJpaTest
@Import(TestcontainersConfiguration.class)
class ExamSessionRepositoryTest {

    private static final Instant NOW = Instant.now();

    @Autowired
    private ExamSessionRepository repository;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void saves_open_session_with_snapshot_and_reads_it_back() {
        ExamSession session = session("ABC123");
        session.open(List.of(
                new ExamSession.SnapshotQuestion(1, 9L, QuestionType.SINGLE_CHOICE, "Thủ đô Pháp?", List.of("Paris", "Lyon"), 0, null, null),
                new ExamSession.SnapshotQuestion(2, 2L, QuestionType.SINGLE_CHOICE, "2 + 2 = ?", List.of("3", "4", "5"), 1, null, null)), 45, NOW);
        Long id = repository.saveAndFlush(session).getId();
        entityManager.clear();

        ExamSession found = repository.findById(id).orElseThrow();

        assertThat(found.getStatus()).isEqualTo(SessionStatus.OPEN);
        assertThat(found.getDurationMinutes()).isEqualTo(45);
        assertThat(found.getResultVisibility()).isEqualTo(ResultVisibility.SCORE_AND_ANSWERS);
        assertThat(found.getMaxScore()).isEqualTo(20);
        assertThat(found.getQuestions()).extracting(SessionQuestion::getPosition).containsExactly(1, 2);
        assertThat(found.getQuestions().get(1).getOptions()).containsExactly("3", "4", "5");
        assertThat(jdbc.queryForObject("SELECT status FROM exam_session WHERE id = ?", String.class, id))
                .isEqualTo("OPEN");
    }

    @Test
    void access_code_is_unique_across_all_sessions() {
        repository.saveAndFlush(session("ABC123"));

        assertThatThrownBy(() -> repository.saveAndFlush(session("ABC123")))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void version_increases_on_every_change() {
        ExamSession session = repository.saveAndFlush(session("ABC123"));
        long before = jdbc.queryForObject("SELECT version FROM exam_session WHERE id = ?", Long.class, session.getId());

        session.lockJoin();
        repository.saveAndFlush(session);

        assertThat(jdbc.queryForObject("SELECT version FROM exam_session WHERE id = ?", Long.class, session.getId()))
                .isEqualTo(before + 1);
    }

    /** Tìm theo tên hoặc mã, không phân biệt hoa thường; trạng thái rỗng thì không lọc trạng thái. */
    @Test
    void search_matches_title_or_access_code_with_optional_status() {
        ExamSession byTitle = repository.saveAndFlush(session("AAA111"));
        ExamSession byCode = repository.saveAndFlush(session("KTX999", "Giữa kỳ"));
        repository.saveAndFlush(session("BBB222", "Cuối kỳ"));
        PageRequest page = PageRequest.of(0, 20);

        assertThat(repository.search(1L, null, "%kiểm%", page).getContent()).containsExactly(byTitle);
        assertThat(repository.search(1L, null, "%ktx%", page).getContent()).containsExactly(byCode);
        assertThat(repository.search(1L, SessionStatus.SCHEDULED, "%kỳ%", page).getContent()).hasSize(2);
        assertThat(repository.search(1L, SessionStatus.CLOSED, "%kỳ%", page).getContent()).isEmpty();
        assertThat(repository.search(2L, null, "%kiểm%", page).getContent()).isEmpty();
    }

    private static ExamSession session(String code) {
        return session(code, "Kiểm tra");
    }

    private static ExamSession session(String code, String title) {
        return ExamSession.schedule(1L, 5L, title, NOW.plus(Duration.ofHours(1)), NOW.plus(Duration.ofHours(3)),
                ResultVisibility.SCORE_AND_ANSWERS, true, 20, code, NOW);
    }
}
