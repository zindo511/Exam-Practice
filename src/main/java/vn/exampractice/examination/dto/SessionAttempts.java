package vn.exampractice.examination.dto;

import java.time.Instant;
import java.util.List;

/**
 * Một kỳ thi và tình trạng làm bài của học sinh: người đã tham gia theo thứ tự vào phòng chờ, rồi tới người được
 * giao qua lớp mà chưa vào.
 *
 * @param proctored      kỳ thi có đang bật giám sát không (ADR-0022)
 * @param totalQuestions số câu của đề đã chụp; 0 khi kỳ thi chưa mở
 * @param classrooms     các lớp được giao; rỗng nếu kỳ thi vào bằng mã hoặc đã bị hủy
 */
public record SessionAttempts(
        Long sessionId,
        String title,
        SessionState status,
        Instant startAt,
        Instant endAt,
        boolean proctored,
        int totalQuestions,
        List<AttemptSummary> attempts,
        List<SessionClassroom> classrooms) {

    public SessionAttempts {
        attempts = List.copyOf(attempts);
        classrooms = List.copyOf(classrooms);
    }
}
