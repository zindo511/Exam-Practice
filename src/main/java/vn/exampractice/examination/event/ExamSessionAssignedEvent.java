package vn.exampractice.examination.event;

import java.time.Instant;
import java.util.List;

/**
 * Kỳ thi vừa được giao cho các lớp (ADR-0038), lúc tạo hoặc khi giáo viên thêm lớp.
 *
 * @param classroomIds chỉ các lớp mới được giao, không gồm lớp đã giao từ trước
 */
public record ExamSessionAssignedEvent(Long sessionId, String title, List<Long> classroomIds, Instant startAt,
                                       Instant endAt) {

    public ExamSessionAssignedEvent {
        classroomIds = List.copyOf(classroomIds);
    }
}
