package vn.exampractice.examdesign.internal;

import org.springframework.http.HttpStatus;
import vn.exampractice.shared.error.ErrorCode;

/**
 * Mã lỗi nghiệp vụ của module examdesign (docs/error-codes.md, mục examdesign).
 */
enum ExamDesignErrorCode implements ErrorCode {

    /**
     * Câu hỏi không tồn tại, đã lưu trữ, hoặc thuộc giáo viên khác. Gộp chung để không lộ ID nào
     * đang tồn tại.
     */
    QUESTION_NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy câu hỏi"),

    /** Đề không tồn tại, đã lưu trữ, hoặc thuộc giáo viên khác; gộp chung như QUESTION_NOT_FOUND. */
    EXAM_NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy đề"),

    /** Đưa vào đề một câu không tồn tại, đã lưu trữ hoặc của giáo viên khác. */
    QUESTION_NOT_AVAILABLE(HttpStatus.CONFLICT, "Có câu hỏi không dùng được cho đề"),

    /** Lưu trữ câu hỏi đang nằm trong một đề chưa lưu trữ; phải bỏ câu khỏi đề trước. */
    QUESTION_IN_USE(HttpStatus.CONFLICT, "Câu hỏi đang được dùng trong đề"),

    /** Lưu câu hỏi với key ảnh sai dạng hoặc chưa được tải lên. */
    IMAGE_NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh, hãy tải ảnh lên lại"),

    /** File tải lên không phải ảnh PNG, JPEG, WebP hay SVG (xét theo nội dung file, ADR-0023). */
    IMAGE_TYPE_NOT_SUPPORTED(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Chỉ nhận ảnh PNG, JPEG, WebP hoặc SVG"),

    /** Thư mục không tồn tại hoặc của giáo viên khác (ADR-0028). */
    EXAM_FOLDER_NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy thư mục"),

    /** Thư mục cùng cha đã có tên này, không phân biệt hoa thường. */
    EXAM_FOLDER_NAME_TAKEN(HttpStatus.CONFLICT, "Đã có thư mục cùng tên ở đây"),

    /** Tạo hoặc chuyển thư mục làm cây sâu quá {@link ExamFolder#MAX_DEPTH} cấp. */
    EXAM_FOLDER_TOO_DEEP(HttpStatus.CONFLICT, "Thư mục chỉ lồng được tối đa 5 cấp"),

    /** Chuyển thư mục vào chính nó hoặc thư mục con của nó. */
    EXAM_FOLDER_INVALID_PARENT(HttpStatus.CONFLICT, "Không thể chuyển thư mục vào chính nó hoặc thư mục con của nó"),

    /** Xóa thư mục còn thư mục con hoặc đề chưa lưu trữ. */
    EXAM_FOLDER_NOT_EMPTY(HttpStatus.CONFLICT, "Thư mục còn thư mục con hoặc đề, hãy chuyển hoặc xóa chúng trước");

    private final HttpStatus status;
    private final String defaultMessage;

    ExamDesignErrorCode(HttpStatus status, String defaultMessage) {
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
