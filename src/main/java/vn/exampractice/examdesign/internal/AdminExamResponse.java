package vn.exampractice.examdesign.internal;

import java.time.Instant;

/**
 * Một đề trong danh sách của admin (ADR-0030): như {@link ExamResponse}, thêm giáo viên soạn đề.
 *
 * @param teacherName rỗng nếu tài khoản giáo viên không còn
 */
record AdminExamResponse(
        Long id,
        String title,
        int durationMinutes,
        int questionCount,
        Long teacherId,
        String teacherName,
        Instant createdAt,
        Instant updatedAt) {

    static AdminExamResponse from(Exam exam, int questionCount, String teacherName) {
        return new AdminExamResponse(exam.getId(), exam.getTitle(), exam.getDurationMinutes(), questionCount,
                exam.getTeacherId(), teacherName, exam.getCreatedAt(), exam.getUpdatedAt());
    }
}
