package vn.exampractice.examination.internal;

/**
 * Bộ lọc trạng thái trên bảng điểm của giáo viên ({@code ?status=}). Khác {@link AttemptStatus} ở chỗ
 * có thêm {@link #NOT_STARTED}: học sinh đã vào phòng chờ nhưng chưa có bài làm, và {@link #NOT_JOINED}: được giao
 * qua lớp nhưng chưa vào, hoặc vắng thi nếu kỳ thi đã đóng (ADR-0037).
 */
enum ResultFilter {

    NOT_JOINED(null),
    NOT_STARTED(null),
    IN_PROGRESS(AttemptStatus.IN_PROGRESS),
    SUBMITTED(AttemptStatus.SUBMITTED),
    EXPIRED(AttemptStatus.EXPIRED),
    LOCKED(AttemptStatus.LOCKED);

    private final AttemptStatus attemptStatus;

    ResultFilter(AttemptStatus attemptStatus) {
        this.attemptStatus = attemptStatus;
    }

    /** Trạng thái bài làm tương ứng; rỗng với {@link #NOT_JOINED} và {@link #NOT_STARTED}. */
    AttemptStatus attemptStatus() {
        return attemptStatus;
    }
}
