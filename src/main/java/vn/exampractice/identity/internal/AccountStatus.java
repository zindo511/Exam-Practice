package vn.exampractice.identity.internal;

/**
 * Trạng thái tài khoản (ADR-0030, state-machines.md mục 4). Lưu trong cột {@code identity_user.status}.
 *
 * <p>Chỉ {@link #ACTIVE} đăng nhập và làm mới phiên được.
 */
enum AccountStatus {
    /** Dùng bình thường. */
    ACTIVE,
    /** Giáo viên vừa đăng ký, chờ admin duyệt. */
    PENDING,
    /** Bị admin khóa, hoặc bị từ chối khi duyệt. */
    LOCKED
}
