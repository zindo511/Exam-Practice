package vn.exampractice.examination.internal;

/**
 * Hai tab của "Kỳ thi của tôi". Mỗi kỳ thi đã tham gia nằm đúng ở một tab.
 */
enum MySessionScope {

    /** Việc còn phải làm: kỳ thi chưa mở hoặc đang mở mà học sinh chưa làm xong bài. */
    UPCOMING,

    /** Đã qua: bài đã làm xong, hoặc kỳ thi đã đóng hay bị hủy (kể cả khi học sinh không làm bài). */
    PAST
}
