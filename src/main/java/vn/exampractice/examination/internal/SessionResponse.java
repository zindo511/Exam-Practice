package vn.exampractice.examination.internal;

import java.time.Instant;

/**
 * Kỳ thi trả cho giáo viên, dùng cho cả danh sách và chi tiết.
 *
 * @param maxAttempts     số lần mỗi học sinh được làm bài; 0 là không giới hạn (ADR-0026)
 * @param durationMinutes rỗng tới khi mở kỳ thi
 * @param examUsable chỉ có ở kỳ thi {@code SCHEDULED}: đề còn mở được không (tồn tại, chưa lưu trữ, có
 *                   câu). {@code false} nghĩa là tới giờ job sẽ không mở được, giáo viên nên hủy và tạo kỳ
 *                   thi khác (state-machines.md mục 1). Trạng thái khác thì rỗng: đề đã chụp hoặc không cần nữa.
 * @param participantCount số học sinh đã nhập mã vào kỳ thi
 * @param finishedCount    số học sinh có lần làm mới nhất đã kết thúc (nộp, hết giờ hoặc bị khóa); khớp "Đã xong"
 *                         trong tóm tắt bảng điểm ({@link ResultSummary})
 */
record SessionResponse(
        Long id,
        Long examId,
        String title,
        String accessCode,
        boolean joinOpen,
        SessionStatus status,
        ResultVisibility resultVisibility,
        boolean proctored,
        boolean shuffleQuestions,
        boolean shuffleOptions,
        int maxScore,
        int maxAttempts,
        Instant startAt,
        Instant endAt,
        Integer durationMinutes,
        Instant openedAt,
        Instant closedAt,
        Instant createdAt,
        Boolean examUsable,
        long participantCount,
        long finishedCount) {

    static SessionResponse from(ExamSession session, Boolean examUsable, long participantCount, long finishedCount) {
        return new SessionResponse(session.getId(), session.getExamId(), session.getTitle(),
                session.getAccessCode(), session.isJoinOpen(), session.getStatus(), session.getResultVisibility(),
                session.isProctored(), session.isShuffleQuestions(), session.isShuffleOptions(),
                session.getMaxScore(), session.getMaxAttempts(), session.getStartAt(),
                session.getEndAt(), session.getDurationMinutes(), session.getOpenedAt(), session.getClosedAt(),
                session.getCreatedAt(), examUsable, participantCount, finishedCount);
    }
}
