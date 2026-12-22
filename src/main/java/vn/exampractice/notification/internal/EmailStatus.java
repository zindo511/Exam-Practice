package vn.exampractice.notification.internal;

/** Trạng thái một email trong hàng đợi {@code notify_email} (ADR-0038). Chỉ {@link #PENDING} còn đổi được. */
enum EmailStatus {
    /** Chờ gửi, hoặc chờ thử lại. */
    PENDING,
    SENT,
    /** Đã thử hết số lần mà vẫn lỗi. */
    FAILED,
    /** Không gửi: quá hạn, kỳ thi đã hủy, người nhận chưa liên kết email hoặc đã tắt nhận email. */
    SKIPPED
}
