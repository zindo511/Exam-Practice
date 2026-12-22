package vn.exampractice.examination.event;

import java.time.Instant;
import java.util.List;

/**
 * Kỳ thi vừa bị hủy, do giáo viên hoặc do job (ADR-0038).
 *
 * @param classroomIds   các lớp được giao; rỗng với kỳ thi vào bằng mã
 * @param participantIds học sinh đã tham gia
 */
public record ExamSessionCancelledEvent(Long sessionId, String title, List<Long> classroomIds,
                                        List<Long> participantIds, Instant startAt, Instant endAt) {

    public ExamSessionCancelledEvent {
        classroomIds = List.copyOf(classroomIds);
        participantIds = List.copyOf(participantIds);
    }
}
