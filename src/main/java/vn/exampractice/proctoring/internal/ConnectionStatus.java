package vn.exampractice.proctoring.internal;

/** Trạng thái kết nối của bài làm đang diễn ra trên màn giám sát (ADR-0031). */
enum ConnectionStatus {
    /** Nhận được heartbeat gần đây (hoặc vừa mới bắt đầu bài, chưa quá ngưỡng chờ nhịp đầu). */
    ONLINE,
    /** Quá ngưỡng không thấy heartbeat; chỉ là thông tin hiển thị cho giáo viên, không phải vi phạm (ADR-0012). */
    OFFLINE
}
