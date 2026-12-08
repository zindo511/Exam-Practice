package vn.exampractice.examination.internal;

import java.time.Instant;

/**
 * Kỳ thi trong danh sách và chi tiết của admin (ADR-0030), chỉ đọc.
 *
 * @param teacherName      rỗng nếu tài khoản giáo viên không còn
 * @param durationMinutes  rỗng tới khi mở kỳ thi
 * @param participantCount số học sinh đã nhập mã
 * @param finishedCount    số học sinh có lần làm mới nhất đã kết thúc, như {@link SessionResponse}
 */
record AdminSessionResponse(
        Long id,
        Long examId,
        String title,
        String accessCode,
        SessionStatus status,
        boolean proctored,
        Long teacherId,
        String teacherName,
        Instant startAt,
        Instant endAt,
        Integer durationMinutes,
        Instant openedAt,
        Instant closedAt,
        Instant createdAt,
        long participantCount,
        long finishedCount) {

    static AdminSessionResponse from(ExamSession session, String teacherName, long participantCount,
                                     long finishedCount) {
        return new AdminSessionResponse(session.getId(), session.getExamId(), session.getTitle(),
                session.getAccessCode(), session.getStatus(), session.isProctored(), session.getTeacherId(),
                teacherName, session.getStartAt(), session.getEndAt(), session.getDurationMinutes(),
                session.getOpenedAt(), session.getClosedAt(), session.getCreatedAt(), participantCount,
                finishedCount);
    }
}
