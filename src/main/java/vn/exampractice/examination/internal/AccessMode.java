package vn.exampractice.examination.internal;

/** Ai vào được kỳ thi (ADR-0037); chọn lúc tạo, không đổi được. */
enum AccessMode {

    /** Ai đăng nhập và có mã hoặc link (ADR-0010). */
    CODE,

    /** Chỉ học sinh đang thuộc một trong các lớp được giao; mã chỉ là lối tắt cho họ. */
    CLASS
}
