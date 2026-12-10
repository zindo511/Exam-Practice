package vn.exampractice.shared.mail;

/**
 * Nội dung một email gửi đi (dạng văn bản thuần UTF-8).
 *
 * @param to      địa chỉ người nhận
 * @param subject tiêu đề email
 * @param body    nội dung văn bản thuần
 */
public record EmailMessage(String to, String subject, String body) {

    public EmailMessage {
        to = requireText(to, "to").trim();
        subject = requireText(subject, "subject").trim();
        body = requireText(body, "body");
    }

    private static String requireText(String value, String name) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(name + " must not be blank");
        }
        return value;
    }
}
