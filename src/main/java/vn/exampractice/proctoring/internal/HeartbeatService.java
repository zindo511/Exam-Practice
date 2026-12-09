package vn.exampractice.proctoring.internal;

import java.time.Instant;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.examination.ExaminationApi;
import vn.exampractice.examination.dto.AttemptRef;
import vn.exampractice.examination.dto.AttemptState;
import vn.exampractice.shared.error.BusinessException;

/** Nhận tín hiệu heartbeat từ trình duyệt học sinh đang làm bài (ADR-0031). */
@Service
class HeartbeatService {

    private final ProctorPresenceRepository presenceRepository;
    private final ExaminationApi examinationApi;

    HeartbeatService(ProctorPresenceRepository presenceRepository, ExaminationApi examinationApi) {
        this.presenceRepository = presenceRepository;
        this.examinationApi = examinationApi;
    }

    /**
     * Ghi nhận nhịp mới nhất. Bài làm không tồn tại hoặc của học sinh khác báo {@code ATTEMPT_NOT_FOUND}.
     *
     * <p>Bài không còn {@code IN_PROGRESS} hoặc kỳ thi đang tắt giám sát ({@code proctored = false}, ADR-0022)
     * thì bỏ qua không báo lỗi, giống {@link StudentEventService#report}: heartbeat có thể đến ngay sau khi bài
     * vừa nộp hoặc giáo viên vừa tắt giám sát.
     */
    @Transactional
    void beat(Long studentId, Long attemptId, Integer currentQuestion) {
        AttemptRef attempt = examinationApi.findAttemptOfStudent(attemptId, studentId)
                .orElseThrow(() -> new BusinessException(ProctoringErrorCode.ATTEMPT_NOT_FOUND));
        if (attempt.status() != AttemptState.IN_PROGRESS || !attempt.proctored()) {
            return;
        }
        presenceRepository.upsert(attempt.attemptId(), attempt.sessionId(), attempt.studentId(),
                Instant.now(), currentQuestion);
    }
}
