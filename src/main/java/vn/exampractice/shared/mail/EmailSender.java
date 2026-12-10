package vn.exampractice.shared.mail;

/**
 * Cổng gửi email dùng chung cho ứng dụng.
 *
 * <p>Khi {@code app.mail.enabled=true}, bản cài đặt mặc định gửi email thật qua SMTP ({@link SmtpEmailSender}).
 * Khi tắt (mặc định ở máy phát triển và CI), {@link LoggingEmailSender} ghi nội dung email ra log để không cần
 * cấu hình máy chủ SMTP thật.
 */
public interface EmailSender {

    /**
     * Gửi một email.
     *
     * @throws EmailDeliveryException nếu máy chủ gửi mail nói chuyện bằng giao thức SMTP từ chối hoặc gặp lỗi kết nối
     */
    void send(EmailMessage message);
}
