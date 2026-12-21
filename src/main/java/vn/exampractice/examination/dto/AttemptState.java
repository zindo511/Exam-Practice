package vn.exampractice.examination.dto;

/**
 * Trạng thái bài làm của một học sinh, nhìn từ bên ngoài examination (state-machines.md mục 2), thêm
 * {@link #NOT_JOINED} và {@link #NOT_STARTED} cho học sinh chưa có bài làm (tính lúc đọc, mục 4).
 */
public enum AttemptState {

    /** Được giao kỳ thi qua lớp nhưng chưa vào phòng chờ; kỳ thi đã đóng thì là vắng thi (ADR-0037). */
    NOT_JOINED,

    /** Đã vào phòng chờ, chưa bấm bắt đầu; chưa có bài làm. */
    NOT_STARTED,

    /** Đang làm. */
    IN_PROGRESS,

    /** Học sinh tự nộp. */
    SUBMITTED,

    /** Hết giờ, hoặc kỳ thi đóng khi bài còn đang làm. */
    EXPIRED,

    /** Giáo viên khóa bài vì vi phạm. */
    LOCKED
}
