package vn.exampractice.shared.mail;

/**
 * Lỗi hạ tầng khi gửi email qua máy chủ SMTP thất bại. Module nghiệp vụ bắt lỗi này để chuyển thành
 * {@code BusinessException} phù hợp với ngữ cảnh của mình.
 */
public class EmailDeliveryException extends RuntimeException {

    public EmailDeliveryException(String message, Throwable cause) {
        super(message, cause);
    }
}
