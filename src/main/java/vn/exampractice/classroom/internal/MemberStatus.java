package vn.exampractice.classroom.internal;

/** Trạng thái thành viên lớp. */
enum MemberStatus {

    ACTIVE,

    /** Bị giáo viên xóa khỏi lớp; không tự vào lại bằng mã được, chỉ giáo viên khôi phục. */
    REMOVED
}
