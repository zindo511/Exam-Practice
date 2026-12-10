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

    /** Tự đổi mật khẩu hoặc yêu cầu liên kết/đổi email mà nhập sai mật khẩu hiện tại. */
    WRONG_PASSWORD(HttpStatus.BAD_REQUEST, "Mật khẩu hiện tại không đúng"),

    USER_NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng"),

    /** Thao tác của admin không hợp với trạng thái hiện tại, ví dụ duyệt tài khoản không chờ duyệt. */
    INVALID_ACCOUNT_STATE(HttpStatus.CONFLICT, "Không thể thực hiện với trạng thái hiện tại của tài khoản"),

    /** Admin khóa hoặc từ chối chính mình, để không mất admin cuối cùng. */
    CANNOT_MODIFY_SELF(HttpStatus.CONFLICT, "Không thể khóa chính mình"),

    /** Mã OTP sai, không khớp email đích, đã dùng hoặc đã hết hạn. */
    OTP_INVALID(HttpStatus.BAD_REQUEST, "Mã xác thực không đúng hoặc đã hết hạn"),

    /** Gửi lại mã OTP trước khi hết thời gian chờ tối thiểu giữa hai lần gửi. */
    OTP_COOLDOWN(HttpStatus.TOO_MANY_REQUESTS, "Vui lòng đợi một lát trước khi gửi lại mã xác thực"),

    /** Yêu cầu gửi mã OTP vượt quá giới hạn trong 1 giờ. */
    OTP_RATE_LIMITED(HttpStatus.TOO_MANY_REQUESTS, "Bạn đã yêu cầu gửi mã quá nhiều lần, vui lòng thử lại sau"),

    /** Nhập sai mã OTP quá số lần cho phép; mã bị vô hiệu hóa, phải yêu cầu mã mới. */
    OTP_ATTEMPTS_EXCEEDED(HttpStatus.TOO_MANY_REQUESTS, "Nhập sai mã quá số lần cho phép, vui lòng yêu cầu mã mới"),

    /** Gửi email qua máy chủ SMTP thất bại. */
    EMAIL_SEND_FAILED(HttpStatus.SERVICE_UNAVAILABLE, "Không thể gửi email xác thực lúc này, vui lòng thử lại sau"),

    /** Liên kết hoặc đổi sang email đã được gắn cho tài khoản khác. */
    EMAIL_TAKEN(HttpStatus.CONFLICT, "Email này đã được sử dụng cho tài khoản khác"),

    /** Yêu cầu liên kết đúng email đang gắn sẵn với tài khoản hiện tại. */
    EMAIL_ALREADY_LINKED(HttpStatus.CONFLICT, "Email này đã được liên kết với tài khoản của bạn"),

    /** Token đặt lại mật khẩu sai, đã hết hạn, tài khoản bị khóa hoặc đã được dùng để đổi mật khẩu. */
    RESET_TOKEN_INVALID(HttpStatus.BAD_REQUEST,
            "Phiên đặt lại mật khẩu không hợp lệ hoặc đã hết hạn, vui lòng thực hiện lại");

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
