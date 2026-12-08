package vn.exampractice.identity.internal;

import java.time.Instant;

/**
 * Thông tin một user: sau khi đăng ký, người đang đăng nhập, và danh sách của admin. Không có mật khẩu đã băm.
 */
record UserResponse(Long id, String username, String fullName, Role role, AccountStatus status,
                    Instant createdAt) {

    static UserResponse from(UserAccount user) {
        return new UserResponse(user.getId(), user.getUsername(), user.getFullName(), user.getRole(),
                user.getStatus(), user.getCreatedAt());
    }
}
