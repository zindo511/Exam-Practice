package vn.exampractice.shared.mail;

/**
 * Nội dung một email gửi đi (UTF-8), luôn có bản văn bản thuần và tùy chọn kèm bản HTML
 * ({@code multipart/alternative}) để hiển thị đẹp trên các trình đọc mail hiện đại.
 *
 * @param to       địa chỉ người nhận
 * @param subject  tiêu đề email
 * @param body     nội dung văn bản thuần (dùng làm bản dự phòng và ghi log)
 * @param htmlBody nội dung HTML; có thể {@code null} nếu chỉ gửi văn bản thuần
 */
public record EmailMessage(String to, String subject, String body, String htmlBody) {

    public EmailMessage {
        to = requireText(to, "to").trim();
        subject = requireText(subject, "subject").trim();
        body = requireText(body, "body");
        htmlBody = (htmlBody == null || htmlBody.isBlank()) ? null : htmlBody;
    }

    /** Tạo email chỉ có văn bản thuần. */
    public EmailMessage(String to, String subject, String body) {
        this(to, subject, body, null);
    }

    private static String requireText(String value, String name) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(name + " must not be blank");
        }
        return value;
    }
}
