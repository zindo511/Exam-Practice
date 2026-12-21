package vn.exampractice.examination.internal;

import java.time.Instant;
import java.util.List;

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
 * @param accessMode       vào bằng mã hay giao cho lớp (ADR-0037)
 * @param classrooms       các lớp được giao; rỗng với kỳ thi {@code CODE}
 * @param classProgress    chỉ có khi lấy danh sách theo một lớp và kỳ thi không bị hủy: sĩ số lớp đó và bao nhiêu
 *                         người đã vào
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
        long finishedCount,
        AccessMode accessMode,
        List<AssignedClass> classrooms,
        ClassProgress classProgress) {

    /** Một lớp được giao; {@code name} là tên lớp lúc giao. */
    record AssignedClass(Long id, String name) {
    }

    /** Trong một lớp: sĩ số và số học sinh đã vào kỳ thi. */
    record ClassProgress(long assigned, long joined) {
    }

    static SessionResponse from(ExamSession session, Boolean examUsable, long participantCount, long finishedCount,
                                List<AssignedClass> classrooms, ClassProgress classProgress) {
        return new SessionResponse(session.getId(), session.getExamId(), session.getTitle(),
                session.getAccessCode(), session.isJoinOpen(), session.getStatus(), session.getResultVisibility(),
                session.isProctored(), session.isShuffleQuestions(), session.isShuffleOptions(),
                session.getMaxScore(), session.getMaxAttempts(), session.getStartAt(),
                session.getEndAt(), session.getDurationMinutes(), session.getOpenedAt(), session.getClosedAt(),
                session.getCreatedAt(), examUsable, participantCount, finishedCount,
                session.getAccessMode(), classrooms, classProgress);
    }
}
