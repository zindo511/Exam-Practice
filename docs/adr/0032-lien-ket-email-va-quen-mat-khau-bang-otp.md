# ADR-0032: Liên kết email và quên mật khẩu bằng mã OTP gửi qua SMTP

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-14
- **Liên quan:** [ADR-0029](0029-refresh-token-trong-cookie.md) (refresh token, thu hồi phiên), [ADR-0030](0030-vai-tro-quan-tri-admin.md) (admin đặt lại mật khẩu), [ADR-0004](0004-public-api-va-chieu-phu-thuoc.md) (`shared` không chứa nghiệp vụ)

## Bối cảnh

Tài khoản chỉ có username và mật khẩu. Quên mật khẩu thì chỉ admin đặt lại được, mà admin phải xác minh người hỏi bằng cách khác (gặp trực tiếp, nhắn tin). Cần cho người dùng tự lấy lại mật khẩu.

Ràng buộc:
- Dự án cá nhân, không muốn tốn tiền: gửi email qua SMTP của nhà cung cấp có gói miễn phí (Brevo, Resend, Gmail App Password…).
- Máy phát triển và CI không có SMTP thật, nhưng test vẫn phải chạy được.
- Máy dùng chung ở trường: người khác có thể ngồi vào tab còn đăng nhập.
- Không lộ được email nào đã đăng ký.

## Quyết định

### Gửi email (`shared.mail`)

- Interface `EmailSender.send(EmailMessage)` trong `shared`, chỉ biết gửi `(to, subject, body)`, không biết OTP hay tài khoản. Module nghiệp vụ tự soạn nội dung.
- `MAIL_ENABLED=true`: `SmtpEmailSender` gửi qua `JavaMailSender` (`spring-boot-starter-mail`, STARTTLS cổng 587, timeout 5 giây). Thiếu `MAIL_HOST` hoặc `MAIL_FROM` thì dừng khởi động.
- `MAIL_ENABLED=false` (mặc định): `LoggingEmailSender` ghi nội dung email ra log, gồm cả mã OTP. Chỉ dùng khi phát triển.
- Gửi lỗi thì ném `EmailDeliveryException`; module chuyển thành `EMAIL_SEND_FAILED` (503).

### Mã OTP (`identity`, bảng `identity_otp`)

- Mã 6 chữ số từ `SecureRandom`, sống 10 phút (`OTP_TTL`). Mỗi mã gắn với một người, một mục đích (`LINK_EMAIL`, `RESET_PASSWORD`) và một email đích.
- Chỉ lưu SHA-256 của `userId:purpose:email:code`, không lưu mã gốc. So khớp bằng `MessageDigest.isEqual`.
- Chống lạm dụng: cách nhau tối thiểu 60 giây giữa hai lần gửi (`OTP_COOLDOWN`), tối đa 5 lần mỗi giờ cho mỗi người và mục đích (`OTP_RATE_LIMITED`). Nhập sai 5 lần thì mã bị vô hiệu (`OTP_ATTEMPTS_EXCEEDED`). Số lần sai được lưu dù request báo lỗi (`noRollbackFor`).
- Cấp mã mới thì vô hiệu mã cũ cùng mục đích. Mã đúng thì đánh dấu `used_at`, chỉ dùng một lần. Dòng cũ hơn 24 giờ của người đó bị xóa mỗi lần cấp mã.
- Gửi email thất bại thì rollback mã vừa tạo, để người dùng không bị dính thời gian chờ vì lỗi của SMTP.

### Liên kết email (cần đăng nhập, mọi vai trò)

- `POST /api/users/me/email/request-code` `{ email, currentPassword }` → 204. Phải nhập **mật khẩu hiện tại**: email là chìa khóa lấy lại mật khẩu, không hỏi mật khẩu thì người ngồi vào tab đang mở có thể gắn email của mình rồi chiếm tài khoản.
- `POST /api/users/me/email/confirm` `{ email, code }` → `UserResponse` có email mới.
- Email chuẩn hóa (bỏ khoảng trắng, chữ thường), `UNIQUE` trong database. Trùng tài khoản khác báo `EMAIL_TAKEN`, trùng email đang có báo `EMAIL_ALREADY_LINKED`.
- **Chỉ đổi sang email khác, không có hủy liên kết**, để người dùng không tự bỏ mất cách lấy lại mật khẩu.

### Quên mật khẩu 3 bước (công khai, `/api/auth/**`)

1. `POST /api/auth/forgot-password` `{ email }` → luôn 204 với email hợp lệ. Email không có hoặc tài khoản `LOCKED` thì không gửi gì nhưng trả giống hệt, để không dò được email. Tài khoản `PENDING` vẫn được đặt lại mật khẩu (đăng nhập vẫn chờ duyệt như cũ).
2. `POST /api/auth/verify-reset-otp` `{ email, code }` → tiêu thụ OTP ngay, trả `{ resetToken, expiresIn }`.
3. `POST /api/auth/reset-password` `{ resetToken, newPassword }` → đổi mật khẩu, thu hồi mọi refresh token (đăng xuất mọi thiết bị), vô hiệu các OTP đặt lại mật khẩu còn lại → 204.

`resetToken` là **JWT sống 5 phút** (`PASSWORD_RESET_TOKEN_TTL`), ký bằng cùng `JWT_SECRET`, không lưu database:
- Có claim `purpose=PASSWORD_RESET` và không có `role`. `JwtService.parse` từ chối mọi token có `purpose`, nên `resetToken` không dùng thay access token được.
- Có claim `pwdFp` là SHA-256 của `password_hash` lúc cấp. Bước 3 so với `password_hash` hiện tại: đổi mật khẩu xong thì không còn khớp, nên token **chỉ dùng được một lần** mà không cần bảng lưu.
- Sai chữ ký, hết hạn, sai mục đích, tài khoản bị khóa hoặc mật khẩu đã đổi: `RESET_TOKEN_INVALID` (400).

## Phương án đã cân nhắc

- **Quên mật khẩu 2 bước** (nhập mã và mật khẩu mới cùng một form): ít endpoint hơn, nhưng gõ sai mã thì phải gõ xong mật khẩu mới biết. Người dùng quen kiểu xác nhận mã trước rồi mới đặt mật khẩu.
- **Lưu `resetToken` vào bảng riêng**: thu hồi tường minh, nhưng thêm bảng và entity. Dấu vân tay mật khẩu đã đủ để chỉ dùng một lần.
- **Gửi link có token thay cho mã OTP**: tiện bấm, nhưng cần URL giao diện trong cấu hình backend, và link dễ bị trình quét email mở trước. Mã 6 số dùng chung được cho cả liên kết email.
- **Không hỏi mật khẩu khi liên kết email**: nhanh hơn một ô, nhưng mở đường chiếm tài khoản trên máy dùng chung.
- **Cho hủy liên kết email**: có thể thêm sau nếu cần; hiện tại dễ tự khóa đường lấy lại mật khẩu.
- **Gửi qua HTTP API của nhà cung cấp** (Resend, SendGrid): phụ thuộc một nhà cung cấp. SMTP là chuẩn chung, đổi nhà cung cấp chỉ đổi biến môi trường; muốn đổi sang API chỉ viết thêm một `EmailSender`.

## Hệ quả

- (+) Người dùng tự lấy lại mật khẩu, không phải nhờ admin.
- (+) Không lưu mã OTP gốc và `resetToken` trong database. `resetToken` không dùng để gọi API khác được.
- (+) Máy phát triển và CI không cần SMTP; đổi nhà cung cấp chỉ đổi biến môi trường.
- (−) Gửi email nằm trong request (đồng bộ): SMTP chậm thì request chậm theo, tối đa khoảng 5 giây mỗi bước timeout.
- (−) Tài khoản chưa liên kết email vẫn phải nhờ admin đặt lại mật khẩu.
- (−) `forgot-password` vẫn trả 429 khi gửi quá nhanh với email có tài khoản, khác với email không có tài khoản (luôn 204). Đổi lại người dùng thật thấy thông báo rõ ràng; giới hạn 5 lần/giờ làm việc dò này chậm.
- (−) Đổi `JWT_SECRET` thì mọi `resetToken` đang chờ mất hiệu lực (người dùng làm lại từ đầu).
- Xem lại khi số email tăng: chuyển gửi sang hàng đợi bất đồng bộ, hoặc khi cần xác minh email ngay lúc đăng ký.
