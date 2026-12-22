package vn.exampractice.notification.internal;

/** Loại thông báo (ADR-0038); câu chữ do giao diện ghép từ loại và tên kỳ thi hoặc lớp. */
enum NotificationType {

    /** Học sinh được giao kỳ thi qua lớp. */
    EXAM_ASSIGNED,

    /** Kỳ thi học sinh được giao hoặc đã tham gia bị hủy. */
    EXAM_CANCELLED,

    /** Học sinh xem được kết quả của kỳ thi trước đó đang ẩn. */
    RESULTS_PUBLISHED,

    /** Học sinh được duyệt vào lớp. */
    CLASS_APPROVED,

    /** Giáo viên có bài mới kết thúc; gộp theo kỳ thi. */
    ATTEMPT_FINISHED,

    /** Giáo viên có học sinh chờ duyệt; gộp theo lớp. */
    CLASS_JOIN_REQUESTED;

    /** Chỉ gửi email cho việc học sinh cần biết khi không mở ứng dụng, để giữ hạn mức SMTP cho mã OTP. */
    boolean sentByEmail() {
        return this == EXAM_ASSIGNED || this == EXAM_CANCELLED;
    }
}
