package vn.exampractice.notification.internal;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

import org.springframework.web.util.HtmlUtils;
import vn.exampractice.identity.dto.EmailContact;
import vn.exampractice.shared.mail.EmailMessage;

/**
 * Nội dung email thông báo, bản văn bản thuần và bản HTML cùng kiểu với email mã OTP. Chưa kèm link vì backend chưa có
 * cấu hình địa chỉ giao diện (ADR-0038). Mọi chuỗi động được escape trước khi ghép vào HTML.
 */
final class NotificationEmailTemplate {

    /** Email không biết múi giờ của người đọc nên ghi theo giờ Việt Nam. */
    static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm 'ngày' dd/MM/yyyy").withZone(ZONE);

    private NotificationEmailTemplate() {
    }

    static EmailMessage render(Notification notification, EmailContact contact) {
        return switch (notification.getType()) {
            case EXAM_ASSIGNED -> render(notification, contact, "Bạn được giao kỳ thi mới",
                    "Giáo viên vừa giao cho lớp bạn một kỳ thi.",
                    "Đến giờ, hãy đăng nhập Exam Practice và mở kỳ thi trong mục Kỳ thi của tôi.");
            case EXAM_CANCELLED -> render(notification, contact, "Kỳ thi đã bị hủy",
                    "Kỳ thi dưới đây đã bị hủy, bạn không cần vào thi.",
                    "Nếu cần biết thêm, hãy liên hệ giáo viên của bạn.");
            default -> throw new IllegalArgumentException("Loại thông báo không gửi email: " + notification.getType());
        };
    }

    private static EmailMessage render(Notification notification, EmailContact contact, String heading, String intro,
                                       String advice) {
        // Tiêu đề email là một dòng, nên gộp mọi khoảng trắng, kể cả xuống dòng, trong tên kỳ thi.
        String title = notification.getTitle().replaceAll("\\s+", " ").trim();
        String opens = format(notification.getStartAt());
        String closes = format(notification.getEndAt());
        String footer = "Bạn có thể tắt email thông báo trong phần chuông thông báo của Exam Practice.";
        String text = """
                Xin chào %s,

                %s

                    Kỳ thi: %s
                    Mở lúc: %s
                    Đóng lúc: %s

                %s

                %s
                """.formatted(contact.fullName(), intro, title, opens, closes, advice, footer);
        String html = """
                <!DOCTYPE html>
                <html lang="vi">
                <head>
                  <meta charset="UTF-8">
                  <meta name="viewport" content="width=device-width, initial-scale=1.0">
                  <title>%1$s</title>
                </head>
                <body style="margin:0;padding:0;background-color:#f5f6f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1b1f24;">
                  <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f5f6f8;padding:32px 16px;">
                    <tr>
                      <td align="center">
                        <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
                          <tr>
                            <td align="center" style="padding:0 0 20px 0;font-size:18px;font-weight:700;">Exam Practice</td>
                          </tr>
                          <tr>
                            <td style="background-color:#ffffff;border:1px solid #e0e3e8;border-top:3px solid #1f56b0;border-radius:8px;padding:32px 28px;font-size:15px;line-height:1.6;">
                              <h1 style="margin:0 0 16px 0;font-size:20px;line-height:1.3;font-weight:600;">%1$s</h1>
                              <p style="margin:0 0 12px 0;">Xin chào <strong>%2$s</strong>,</p>
                              <p style="margin:0 0 20px 0;color:#4a515b;">%3$s</p>
                              <div style="margin:0 0 20px 0;background-color:#f4f7fb;border:1px solid #c2d2ea;border-radius:8px;padding:16px;">
                                <div style="font-size:16px;font-weight:600;margin:0 0 8px 0;">%4$s</div>
                                <div style="color:#4a515b;">Mở lúc: <strong>%5$s</strong></div>
                                <div style="color:#4a515b;">Đóng lúc: <strong>%6$s</strong></div>
                              </div>
                              <p style="margin:0;color:#4a515b;">%7$s</p>
                            </td>
                          </tr>
                          <tr>
                            <td align="center" style="padding:18px 8px 0 8px;font-size:12px;line-height:1.5;color:#5b626c;">
                              Email tự động, vui lòng không trả lời thư này.<br>%8$s
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """.formatted(escape(heading), escape(contact.fullName()), escape(intro), escape(title), opens, closes,
                escape(advice), escape(footer));
        return new EmailMessage(contact.email(), "[Exam-Practice] " + heading + ": " + title, text, html);
    }

    private static String format(Instant time) {
        return TIME.format(time);
    }

    private static String escape(String value) {
        return HtmlUtils.htmlEscape(value, "UTF-8");
    }
}
