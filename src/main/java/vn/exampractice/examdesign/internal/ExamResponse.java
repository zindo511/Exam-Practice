package vn.exampractice.examdesign.internal;

import java.time.Instant;

/**
 * Một đề trong danh sách: thư mục chứa đề (ADR-0028), tiêu đề, thời lượng, số câu.
 */
record ExamResponse(
        Long id,
        Long folderId,
        String title,
        int durationMinutes,
        int questionCount,
        Instant createdAt,
        Instant updatedAt) {

    /** @param questionCount lấy từ truy vấn đếm, để không phải tải danh sách câu của từng đề */
    static ExamResponse from(Exam exam, int questionCount) {
        return new ExamResponse(exam.getId(), exam.getFolderId(), exam.getTitle(), exam.getDurationMinutes(), questionCount,
                exam.getCreatedAt(), exam.getUpdatedAt());
    }
}
