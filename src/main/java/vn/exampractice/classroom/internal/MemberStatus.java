package vn.exampractice.classroom.internal;

/** Trạng thái thành viên lớp. */
enum MemberStatus {

    /** Đã nhập mã lớp, chờ giáo viên duyệt; chưa thấy và chưa vào được kỳ thi của lớp. */
    PENDING,

    ACTIVE,

    /** Bị giáo viên từ chối hoặc xóa khỏi lớp; không tự vào lại bằng mã được, chỉ giáo viên cho vào lại. */
    REMOVED
}
