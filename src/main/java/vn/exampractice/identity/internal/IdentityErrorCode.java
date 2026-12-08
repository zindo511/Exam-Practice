package vn.exampractice.identity.internal;

import org.springframework.http.HttpStatus;
import vn.exampractice.shared.error.ErrorCode;

/**
 * Mã lỗi nghiệp vụ của module identity (docs/error-codes.md, mục identity).
 */
enum IdentityErrorCode implements ErrorCode {

    USERNAME_TAKEN(HttpStatus.CONFLICT, "Tên đăng nhập đã được sử dụng"),

    /**
     * Dùng chung cho "không có username này" và "sai mật khẩu", để không ai dò được username nào
     * đã tồn tại bằng cách thử đăng nhập.
     */
    INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED, "Tên đăng nhập hoặc mật khẩu không đúng"),

    /** Làm mới phiên khi thiếu refresh token, token không có, đã thu hồi hoặc đã hết hạn (ADR-0029). */
    REFRESH_TOKEN_INVALID(HttpStatus.UNAUTHORIZED, "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại"),

    /** Đúng mật khẩu nhưng giáo viên chưa được duyệt (ADR-0030). */
    ACCOUNT_PENDING(HttpStatus.FORBIDDEN, "Tài khoản giáo viên đang chờ quản trị viên duyệt"),

    /** Đúng mật khẩu nhưng tài khoản bị khóa hoặc bị từ chối (ADR-0030). */
    ACCOUNT_LOCKED(HttpStatus.FORBIDDEN, "Tài khoản đã bị khóa, hãy liên hệ quản trị viên"),

    /** Tự đổi mật khẩu mà nhập sai mật khẩu hiện tại. */
    WRONG_PASSWORD(HttpStatus.BAD_REQUEST, "Mật khẩu hiện tại không đúng"),

    USER_NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng"),

    /** Thao tác của admin không hợp với trạng thái hiện tại, ví dụ duyệt tài khoản không chờ duyệt. */
    INVALID_ACCOUNT_STATE(HttpStatus.CONFLICT, "Không thể thực hiện với trạng thái hiện tại của tài khoản"),

    /** Admin khóa hoặc từ chối chính mình, để không mất admin cuối cùng. */
    CANNOT_MODIFY_SELF(HttpStatus.CONFLICT, "Không thể khóa chính mình");

    private final HttpStatus status;
    private final String defaultMessage;

    IdentityErrorCode(HttpStatus status, String defaultMessage) {
        this.status = status;
        this.defaultMessage = defaultMessage;
    }

    @Override
    public String code() {
        return name();
    }

    @Override
    public HttpStatus status() {
        return status;
    }

    @Override
    public String defaultMessage() {
        return defaultMessage;
    }
}
