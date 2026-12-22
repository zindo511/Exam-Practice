# Bảng mã lỗi

Danh sách các giá trị `code` trong response lỗi `ProblemDetail`. Định dạng và cách dùng xem [README, mục 6.6](../README.md#66-response-lỗi-problemdetail-rfc-9457).

Khi thêm một mã lỗi mới, **bổ sung vào file này** trong cùng commit.

## Mã chung

| `code` | Status | Khi nào |
|---|---|---|
| `VALIDATION_FAILED` | 400 | Dữ liệu đầu vào không hợp lệ (kèm `errors`) |
| `MALFORMED_REQUEST` | 400 | Body không đọc được, sai kiểu tham số, thiếu tham số bắt buộc, `sort` theo field không tồn tại |
| `UNAUTHENTICATED` | 401 | Thiếu access token, token sai hoặc hết hạn (giao diện làm mới phiên rồi gửi lại) |
| `FORBIDDEN` | 403 | Không đủ quyền |
| `NOT_FOUND` | 404 | Không tìm thấy tài nguyên hoặc endpoint |
| `METHOD_NOT_ALLOWED` | 405 | Sai HTTP method |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | `Content-Type` của request không được hỗ trợ (ví dụ gửi `text/plain` cho endpoint nhận JSON) |
| `PAYLOAD_TOO_LARGE` | 413 | File tải lên vượt quá dung lượng cho phép (ảnh câu hỏi tối đa 2 MB) |
| `CONCURRENT_MODIFICATION` | 409 | Dữ liệu vừa bị thao tác khác cập nhật (optimistic locking), cần tải lại rồi thử lại |
| `INTERNAL_ERROR` | 500 | Lỗi không lường trước (chi tiết chỉ ghi trong log server) |

## Mã nghiệp vụ

Status `404` cho "không tìm thấy", `409` cho vi phạm luật hoặc sai trạng thái, `429` khi vượt giới hạn số lần thử.

### identity

| `code` | Status | Khi nào |
|---|---|---|
| `USERNAME_TAKEN` | 409 | Đăng ký với tên đăng nhập đã có (không phân biệt hoa thường) |
| `INVALID_CREDENTIALS` | 401 | Đăng nhập sai tên đăng nhập hoặc mật khẩu; không nói rõ sai phần nào để không lộ username nào đã tồn tại |
| `ACCOUNT_PENDING` | 403 | Đăng nhập đúng mật khẩu nhưng tài khoản giáo viên đang chờ admin duyệt ([ADR-0030](adr/0030-vai-tro-quan-tri-admin.md)) |
| `ACCOUNT_LOCKED` | 403 | Đăng nhập đúng mật khẩu nhưng tài khoản bị khóa hoặc bị từ chối khi duyệt |
| `WRONG_PASSWORD` | 400 | Tự đổi mật khẩu (`PUT /api/users/me/password`) hoặc yêu cầu liên kết/đổi email (`POST /api/users/me/email/request-code`) mà nhập sai mật khẩu hiện tại |
| `USER_NOT_FOUND` | 404 | Admin thao tác trên người dùng không tồn tại |
| `INVALID_ACCOUNT_STATE` | 409 | Admin duyệt tài khoản không chờ duyệt, khóa tài khoản không đang dùng, mở khóa tài khoản không bị khóa |
| `CANNOT_MODIFY_SELF` | 409 | Admin khóa hoặc từ chối chính mình |
| `REFRESH_TOKEN_INVALID` | 401 | Làm mới phiên (`POST /api/auth/refresh`) khi thiếu cookie refresh token, token không có, đã thu hồi hoặc đã hết hạn, hoặc tài khoản không còn `ACTIVE`; dùng lại token đã thu hồi thì mọi phiên của người đó bị thu hồi ([ADR-0029](adr/0029-refresh-token-trong-cookie.md)) |
| `OTP_INVALID` | 400 | Mã OTP không đúng, không khớp email đích, đã dùng hoặc đã hết hạn ([ADR-0032](adr/0032-lien-ket-email-va-quen-mat-khau-bang-otp.md)) |
| `OTP_COOLDOWN` | 429 | Gửi lại mã OTP khi chưa hết thời gian chờ tối thiểu giữa hai lần gửi (mặc định 60 giây) |
| `OTP_RATE_LIMITED` | 429 | Yêu cầu gửi mã OTP vượt quá giới hạn trong 1 giờ (mặc định 5 lần) |
| `OTP_ATTEMPTS_EXCEEDED` | 429 | Nhập sai mã OTP quá số lần cho phép (mặc định 5 lần); mã bị vô hiệu hóa, phải yêu cầu mã mới |
| `EMAIL_SEND_FAILED` | 503 | Không gửi được email qua máy chủ SMTP |
| `EMAIL_TAKEN` | 409 | Liên kết hoặc đổi sang email đã thuộc về một tài khoản khác |
| `EMAIL_ALREADY_LINKED` | 409 | Yêu cầu liên kết đúng email đang gắn sẵn với tài khoản hiện tại |
| `RESET_TOKEN_INVALID` | 400 | Token đặt lại mật khẩu (`POST /api/auth/reset-password`) sai, hết hạn, tài khoản bị khóa hoặc mật khẩu đã đổi trước đó |

### examdesign

| `code` | Status | Khi nào |
|---|---|---|
| `QUESTION_NOT_FOUND` | 404 | Câu hỏi không tồn tại, đã lưu trữ, hoặc thuộc giáo viên khác |
| `EXAM_NOT_FOUND` | 404 | Đề không tồn tại, đã lưu trữ, hoặc thuộc giáo viên khác |
| `QUESTION_NOT_AVAILABLE` | 409 | Thay danh sách câu của đề bằng câu không tồn tại, đã lưu trữ hoặc của giáo viên khác; `detail` liệt kê ID các câu đó |
| `QUESTION_IN_USE` | 409 | Lưu trữ câu hỏi đang nằm trong một đề chưa lưu trữ; `detail` liệt kê tên các đề đó |
| `IMAGE_NOT_FOUND` | 404 | Lưu câu hỏi với key ảnh sai dạng hoặc chưa được tải lên |
| `IMAGE_TYPE_NOT_SUPPORTED` | 415 | Tải lên file không phải ảnh PNG, JPEG, WebP hay SVG (xét theo nội dung file, không theo tên) |
| `EXAM_FOLDER_NOT_FOUND` | 404 | Thư mục đề không tồn tại hoặc của giáo viên khác (ADR-0028) |
| `EXAM_FOLDER_NAME_TAKEN` | 409 | Thư mục cùng cha đã có tên này, không phân biệt hoa thường |
| `EXAM_FOLDER_TOO_DEEP` | 409 | Tạo hoặc chuyển thư mục làm cây sâu quá 5 cấp |
| `EXAM_FOLDER_INVALID_PARENT` | 409 | Chuyển thư mục vào chính nó hoặc thư mục con của nó |
| `EXAM_FOLDER_NOT_EMPTY` | 409 | Xóa thư mục còn thư mục con hoặc đề chưa lưu trữ |
| `SUBJECT_NOT_FOUND` | 404 | Môn không tồn tại hoặc của giáo viên khác (ADR-0035) |
| `SUBJECT_NAME_TAKEN` | 409 | Giáo viên đã có môn tên này, không phân biệt hoa thường |
| `SUBJECT_NOT_EMPTY` | 409 | Xóa môn còn chuyên đề |
| `TOPIC_NOT_FOUND` | 404 | Chuyên đề không tồn tại hoặc thuộc môn của giáo viên khác (ADR-0035) |
| `TOPIC_NAME_TAKEN` | 409 | Môn đã có chuyên đề tên này, không phân biệt hoa thường |
| `TOPIC_NOT_EMPTY` | 409 | Xóa chuyên đề còn câu hỏi chưa lưu trữ |
| `AUTO_PICK_NOT_ENOUGH` | 409 | Bốc câu theo ma trận mà có quy tắc không đủ câu; `detail` ghi số cần và số có của từng quy tắc thiếu, không bốc câu nào |

### classroom

| `code` | Status | Khi nào |
|---|---|---|
| `CLASSROOM_NOT_FOUND` | 404 | Lớp không tồn tại hoặc của giáo viên khác; với học sinh: không thuộc lớp, hoặc lớp đã lưu trữ ([ADR-0037](adr/0037-lop-hoc-va-giao-ky-thi-cho-lop.md)) |
| `CLASSROOM_ARCHIVED` | 409 | Sửa lớp đang lưu trữ hoặc thành viên của lớp đó; khôi phục lớp thì sửa được |
| `CLASSROOM_NAME_TAKEN` | 409 | Tạo, đổi tên hoặc khôi phục lớp mà giáo viên đang có lớp khác cùng tên (không phân biệt hoa thường, khoảng trắng thừa); lớp đã lưu trữ không tính |
| `CLASS_MEMBER_NOT_FOUND` | 404 | Duyệt, từ chối hoặc xóa học sinh chưa từng nhập mã lớp, hoặc vừa tự hủy yêu cầu |
| `INVALID_CLASS_CODE` | 409 | Mã lớp sai, lớp đã lưu trữ hoặc đang khóa nhận thành viên; chỉ mã sai mới tính vào giới hạn nhập sai |
| `CLASS_CODE_ATTEMPTS_EXCEEDED` | 429 | Nhập sai mã lớp 5 lần trong 15 phút; tạm chặn nhập mã lớp 15 phút |
| `CLASS_MEMBER_REMOVED` | 403 | Học sinh bị từ chối hoặc đã bị xóa khỏi lớp nhập lại mã lớp; phải nhờ giáo viên cho vào lại |
| `CLASS_REQUEST_NOT_PENDING` | 409 | Học sinh hủy yêu cầu vào lớp đã được duyệt, bị từ chối, hoặc không có |

### examination

| `code` | Status | Khi nào |
|---|---|---|
| `SESSION_NOT_FOUND` | 404 | Kỳ thi không tồn tại hoặc thuộc giáo viên khác |
| `ATTEMPT_NOT_FOUND` | 404 | Bài làm không tồn tại hoặc không thuộc về người gọi |
| `INVALID_ACCESS_CODE` | 409 | Mã kỳ thi sai, kỳ thi đã kết thúc, hoặc đã khóa tham gia; chỉ mã sai mới tính vào giới hạn nhập sai |
| `NOT_CLASS_MEMBER` | 403 | Nhập đúng mã của kỳ thi giao cho lớp nhưng không thuộc lớp nào được giao; không tính là lần sai, không nêu tên lớp hay kỳ thi ([ADR-0037](adr/0037-lop-hoc-va-giao-ky-thi-cho-lop.md)) |
| `SESSION_JOIN_CLOSED` | 409 | Học sinh trong lớp vào kỳ thi được giao (`POST /api/exam/my-sessions/{id}/join`) khi đã khóa tham gia hoặc kỳ thi đã kết thúc |
| `CLASSROOM_NOT_AVAILABLE` | 409 | Giao kỳ thi cho lớp không tồn tại, của giáo viên khác hoặc đã lưu trữ |
| `ACCESS_CODE_ATTEMPTS_EXCEEDED` | 429 | Nhập sai mã quá 5 lần trong 15 phút; tạm chặn nhập mã 15 phút |
| `SESSION_NOT_OPEN` | 409 | Kỳ thi chưa mở hoặc đã đóng |
| `INVALID_SESSION_STATE` | 409 | Thao tác không hợp lệ với trạng thái hiện tại của kỳ thi (ví dụ hủy kỳ thi đã mở) |
| `EXAM_NOT_AVAILABLE` | 409 | Đề không tồn tại, không phải của giáo viên, đã lưu trữ hoặc không có câu nào, khi tạo hoặc mở kỳ thi |
| `NOT_A_PARTICIPANT` | 409 | Bắt đầu làm bài khi chưa nhập mã tham gia kỳ thi |
| `ATTEMPT_ALREADY_STARTED` | 409 | Học sinh đang có bài làm dở trong kỳ thi này |
| `ATTEMPT_LIMIT_REACHED` | 409 | Học sinh đã dùng hết số lần làm bài của kỳ thi ([ADR-0026](adr/0026-cho-lam-bai-nhieu-lan.md)) |
| `ATTEMPT_EXPIRED` | 409 | Bài thi đã hết giờ |
| `ATTEMPT_ALREADY_SUBMITTED` | 409 | Bài thi đã nộp |
| `ATTEMPT_LOCKED` | 409 | Bài thi bị giáo viên khóa |
| `SESSION_QUESTION_NOT_FOUND` | 404 | Lưu đáp án cho câu không thuộc bản chụp đề của kỳ thi |
| `ANSWER_TYPE_MISMATCH` | 400 | Đáp án (hoặc đáp án đúng khi giáo viên sửa) không đúng loại câu: lựa chọn cho câu trả lời ngắn, text cho câu trắc nghiệm, một lựa chọn cho câu nhiều đáp án hoặc ngược lại, đúng sai từng ý cho câu không phải đúng sai hoặc ngược lại ([ADR-0025](adr/0025-cau-hoi-tra-loi-ngan.md), [ADR-0033](adr/0033-trac-nghiem-nhieu-dap-an.md), [ADR-0034](adr/0034-cau-dung-sai-va-trong-so-cau.md)) |

### proctoring

| `code` | Status | Khi nào |
|---|---|---|
| `SESSION_NOT_FOUND` | 404 | Xem bảng giám sát hoặc nhật ký của kỳ thi không tồn tại hoặc thuộc giáo viên khác |
| `ATTEMPT_NOT_FOUND` | 404 | Gửi sự kiện giám sát cho bài làm không tồn tại hoặc của học sinh khác; xem nhật ký của bài làm không thuộc kỳ thi |

Hai mã này cùng tên và status với `examination` vì cùng ý nghĩa.

Cộng giờ và khóa bài trả thẳng mã của `examination`: `ATTEMPT_NOT_FOUND`, `ATTEMPT_ALREADY_SUBMITTED`, `ATTEMPT_EXPIRED`, `ATTEMPT_LOCKED`.

### notification

| `code` | Status | Khi nào |
|---|---|---|
| `NOTIFICATION_NOT_FOUND` | 404 | Đánh dấu đã đọc thông báo không tồn tại hoặc của người khác |
