package vn.exampractice.examination.event;

/**
 * Một bài làm vừa kết thúc vì học sinh nộp hoặc vì hết giờ (ADR-0038). Bài bị giáo viên khóa thì không phát.
 */
public record AttemptFinishedEvent(Long attemptId, Long sessionId, String title, Long teacherId) {
}
