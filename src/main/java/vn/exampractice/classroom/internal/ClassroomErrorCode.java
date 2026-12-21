package vn.exampractice.classroom.internal;

import org.springframework.http.HttpStatus;
import vn.exampractice.shared.error.ErrorCode;

/** Mã lỗi nghiệp vụ của module classroom (docs/error-codes.md, mục classroom). */
enum ClassroomErrorCode implements ErrorCode {

    /** Lớp không tồn tại, của giáo viên khác, hoặc học sinh không thuộc lớp; gộp chung để không lộ ID. */
    CLASSROOM_NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy lớp học"),

    /** Sửa lớp đã lưu trữ. */
    CLASSROOM_ARCHIVED(HttpStatus.CONFLICT, "Lớp học đã được lưu trữ"),

    /** Giáo viên đang có lớp khác cùng tên; lớp đã lưu trữ không tính. */
    CLASSROOM_NAME_TAKEN(HttpStatus.CONFLICT, "Bạn đang có lớp khác cùng tên"),

    /** Học sinh chưa từng xin vào lớp này, hoặc vừa tự hủy yêu cầu. */
    CLASS_MEMBER_NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy học sinh, có thể em vừa hủy yêu cầu vào lớp. Hãy xem lại danh sách."),

    /** Mã sai, lớp đã lưu trữ hoặc đang khóa nhận thành viên; chỉ mã sai mới tính vào giới hạn nhập sai. */
    INVALID_CLASS_CODE(HttpStatus.CONFLICT, "Mã lớp không đúng hoặc lớp không nhận thành viên"),

    /** Nhập sai mã quá 5 lần trong 15 phút; tạm chặn nhập mã lớp 15 phút. */
    CLASS_CODE_ATTEMPTS_EXCEEDED(HttpStatus.TOO_MANY_REQUESTS, "Nhập sai mã lớp quá nhiều lần, vui lòng thử lại sau"),

    /** Học sinh bị từ chối hoặc đã bị xóa khỏi lớp thì không tự vào lại bằng mã được. */
    CLASS_MEMBER_REMOVED(HttpStatus.FORBIDDEN, "Bạn không được duyệt hoặc đã bị xóa khỏi lớp này. Hãy liên hệ giáo viên."),

    /** Hủy yêu cầu vào lớp đã được duyệt, bị từ chối, hoặc không có. */
    CLASS_REQUEST_NOT_PENDING(HttpStatus.CONFLICT, "Yêu cầu vào lớp này không còn chờ duyệt");

    private final HttpStatus status;
    private final String defaultMessage;

    ClassroomErrorCode(HttpStatus status, String defaultMessage) {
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
