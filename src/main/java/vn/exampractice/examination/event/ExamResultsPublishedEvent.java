package vn.exampractice.examination.event;

import java.util.List;

/**
 * Giáo viên vừa cho học sinh xem kết quả của kỳ thi trước đó đang ẩn (ADR-0038).
 *
 * @param studentIds học sinh có bài đã kết thúc
 */
public record ExamResultsPublishedEvent(Long sessionId, String title, List<Long> studentIds) {

    public ExamResultsPublishedEvent {
        studentIds = List.copyOf(studentIds);
    }
}
