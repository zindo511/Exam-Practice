package vn.exampractice.identity.internal;

import java.time.Duration;

import vn.exampractice.shared.mail.EmailMessage;

/**
 * Tạo nội dung email OTP (cả bản văn bản thuần lẫn bản HTML đồng bộ bảng màu của Exam Practice).
 *
 * <p>Mọi chuỗi động ({@code fullName}, {@code username}...) đều được escape HTML trước khi ghép để tránh
 * chèn thẻ HTML lạ vào thư gửi người dùng.
 */
final class OtpEmailTemplate {

    private OtpEmailTemplate() {
    }

    static EmailMessage linkEmail(UserAccount user, String targetEmail, String code, Duration ttl) {
        String duration = formatDuration(ttl);
        String subject = "[Exam-Practice] Mã xác thực liên kết email";
        String plainBody = """
                Xin chào %s,

                Mã xác thực để liên kết email với tài khoản Exam-Practice (@%s) của bạn là:

                    %s

                Mã có hiệu lực trong %s và chỉ sử dụng được một lần.
                Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này và kiểm tra lại bảo mật tài khoản.
                """.formatted(user.getFullName(), user.getUsername(), code, duration);

        String htmlBody = renderHtml(
                "Mã xác thực liên kết email: " + code + " (hiệu lực " + duration + ")",
                "Xác thực liên kết email",
                user.getFullName(),
                "Bạn vừa yêu cầu liên kết địa chỉ email này với tài khoản",
                user.getUsername(),
                code,
                duration,
                "Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email và kiểm tra lại mật khẩu tài khoản. Không chia sẻ mã này cho bất kỳ ai."
        );
        return new EmailMessage(targetEmail, subject, plainBody, htmlBody);
    }

    static EmailMessage resetPassword(UserAccount user, String targetEmail, String code, Duration ttl) {
        String duration = formatDuration(ttl);
        String subject = "[Exam-Practice] Mã xác thực đặt lại mật khẩu";
        String plainBody = """
                Xin chào %s,

                Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản Exam-Practice (@%s).
                Mã xác thực của bạn là:

                    %s

                Mã có hiệu lực trong %s và chỉ sử dụng được một lần.
                Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này — mật khẩu của bạn vẫn không thay đổi.
                """.formatted(user.getFullName(), user.getUsername(), code, duration);

        String htmlBody = renderHtml(
                "Mã xác thực đặt lại mật khẩu: " + code + " (hiệu lực " + duration + ")",
                "Đặt lại mật khẩu",
                user.getFullName(),
                "Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản",
                user.getUsername(),
                code,
                duration,
                "Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này — mật khẩu hiện tại của bạn vẫn không thay đổi. Không chia sẻ mã này cho bất kỳ ai."
        );
        return new EmailMessage(targetEmail, subject, plainBody, htmlBody);
    }

    static String formatDuration(Duration ttl) {
        long minutes = ttl.toMinutes();
        if (minutes > 0 && ttl.toSecondsPart() == 0) {
            return minutes + " phút";
        }
        return ttl.toSeconds() + " giây";
    }

    static String escapeHtml(String value) {
        if (value == null) {
            return "";
        }
        StringBuilder out = new StringBuilder(value.length());
        for (int i = 0; i < value.length(); i++) {
            char ch = value.charAt(i);
            switch (ch) {
                case '&' -> out.append("&amp;");
                case '<' -> out.append("&lt;");
                case '>' -> out.append("&gt;");
                case '"' -> out.append("&quot;");
                case '\'' -> out.append("&#39;");
                default -> out.append(ch);
            }
        }
        return out.toString();
    }

    private static String renderHtml(String preheader, String heading, String fullName, String introText,
                                     String username, String code, String duration, String securityNotice) {
        // Dùng bảng + CSS inline theo chuẩn email client (Gmail, Outlook, Apple Mail), giữ đúng bảng màu tokens.ts.
        return """
                <!DOCTYPE html>
                <html lang="vi">
                <head>
                  <meta charset="UTF-8">
                  <meta name="viewport" content="width=device-width, initial-scale=1.0">
                  <title>%s</title>
                </head>
                <body style="margin:0;padding:0;background-color:#f5f6f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1b1f24;">
                  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">%s</div>
                  <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f5f6f8;padding:32px 16px;">
                    <tr>
                      <td align="center">
                        <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
                          <tr>
                            <td align="center" style="padding:0 0 20px 0;">
                              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                                <tr>
                                  <td style="background-color:#1f56b0;color:#ffffff;font-size:14px;font-weight:700;width:30px;height:30px;line-height:30px;text-align:center;border-radius:6px;letter-spacing:0.5px;">EP</td>
                                  <td style="padding-left:10px;font-size:18px;font-weight:700;color:#1b1f24;letter-spacing:-0.01em;">Exam Practice</td>
                                </tr>
                              </table>
                            </td>
                          </tr>
                          <tr>
                            <td style="background-color:#ffffff;border:1px solid #e0e3e8;border-top:3px solid #1f56b0;border-radius:8px;padding:32px 28px;">
                              <h1 style="margin:0 0 16px 0;font-size:20px;line-height:1.3;font-weight:600;color:#1b1f24;">%s</h1>
                              <p style="margin:0 0 12px 0;font-size:15px;line-height:1.6;color:#1b1f24;">Xin chào <strong>%s</strong>,</p>
                              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#4a515b;">
                                %s <span style="display:inline-block;background-color:#eff1f4;color:#1b1f24;font-family:ui-monospace,'Cascadia Mono',Consolas,monospace;font-size:13px;font-weight:600;padding:1px 7px;border-radius:4px;">@%s</span>.
                                Nhập mã xác thực dưới đây để tiếp tục:
                              </p>
                              <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;">
                                <tr>
                                  <td align="center" style="background-color:#f4f7fb;border:1px solid #c2d2ea;border-radius:8px;padding:22px 16px;">
                                    <div style="font-size:11px;font-weight:600;letter-spacing:1.4px;text-transform:uppercase;color:#5b626c;margin:0 0 8px 0;">Mã xác thực</div>
                                    <div style="font-family:ui-monospace,'Cascadia Mono',Consolas,monospace;font-size:34px;font-weight:700;letter-spacing:10px;padding-left:10px;color:#1f56b0;line-height:1.2;user-select:all;-webkit-user-select:all;cursor:pointer;">%s</div>
                                    <div style="font-size:12px;color:#5b626c;margin:10px 0 0 0;">Nhấp vào mã để chọn nhanh và sao chép</div>
                                  </td>
                                </tr>
                              </table>
                              <p style="margin:0 0 20px 0;font-size:14px;line-height:1.55;color:#4a515b;text-align:center;">
                                Mã có hiệu lực trong <strong style="color:#1b1f24;">%s</strong> và chỉ sử dụng được một lần.
                              </p>
                              <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0">
                                <tr>
                                  <td style="background-color:#fcf7ec;border:1px solid #ecd59c;border-radius:6px;padding:12px 14px;font-size:13px;line-height:1.55;color:#7d4709;">
                                    %s
                                  </td>
                                </tr>
                              </table>
                            </td>
                          </tr>
                          <tr>
                            <td align="center" style="padding:18px 8px 0 8px;font-size:12px;line-height:1.5;color:#5b626c;">
                              Email tự động từ hệ thống Exam Practice — vui lòng không trả lời thư này.
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """.formatted(
                escapeHtml(heading),
                escapeHtml(preheader),
                escapeHtml(heading),
                escapeHtml(fullName),
                escapeHtml(introText),
                escapeHtml(username),
                escapeHtml(code),
                escapeHtml(duration),
                escapeHtml(securityNotice));
    }
}
