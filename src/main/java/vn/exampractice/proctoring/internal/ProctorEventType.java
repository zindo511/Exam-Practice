package vn.exampractice.proctoring.internal;

/** Loại sự kiện trong nhật ký giám sát (database.md mục 6). */
enum ProctorEventType {

    /** Trình duyệt báo: học sinh rời tab làm bài. */
    TAB_HIDDEN,

    /** Trình duyệt báo: học sinh quay lại tab làm bài. */
    TAB_VISIBLE,

    /** Trình duyệt báo: học sinh thoát toàn màn hình. */
    FULLSCREEN_EXIT,

    /**
     * Trình duyệt báo: trang làm bài vẫn hiển thị nhưng trình duyệt mất focus quá vài giây, tức học sinh đang dùng
     * ứng dụng khác (máy tính, ứng dụng nhắn tin) đè lên mà không rời tab.
     */
    FOCUS_LOST,

    /** Trình duyệt báo: học sinh quay lại trang làm bài sau {@link #FOCUS_LOST}. */
    FOCUS_RETURNED,

    /** Giáo viên cộng giờ. */
    TEACHER_EXTENDED_TIME,

    /** Giáo viên khóa bài vì vi phạm. */
    TEACHER_LOCKED;

    /** Có tính vào số vi phạm không. Số vi phạm chỉ để giáo viên tham khảo, hệ thống không tự phạt (ADR-0012). */
    boolean isViolation() {
        return this == TAB_HIDDEN || this == FULLSCREEN_EXIT || this == FOCUS_LOST;
    }
}
