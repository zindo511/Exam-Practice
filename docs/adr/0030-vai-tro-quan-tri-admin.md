# ADR-0030: Vai trò quản trị ADMIN, duyệt tài khoản giáo viên

- **Trạng thái:** Đề xuất
- **Ngày:** 2026-12-08
- **Liên quan:** [ADR-0002](0002-chia-bon-module.md) (bốn module), [ADR-0004](0004-public-api-va-chieu-phu-thuoc.md) (chiều phụ thuộc), [ADR-0015](0015-lay-nguoi-dang-nhap-qua-authentication-principal.md) (role trong JWT), [ADR-0029](0029-refresh-token-trong-cookie.md) (refresh token)

## Bối cảnh

Hệ thống chỉ có STUDENT và TEACHER. Ai đăng ký cũng tự chọn được TEACHER (README 3.1), và không ai xem hay xử lý được tài khoản của người khác: quên mật khẩu, tài khoản phá hoại, giáo viên giả. Cần một vai trò quản trị.

Ràng buộc:
- Dữ liệu nằm rải ở bốn module; mỗi module chỉ đọc và ghi bảng của mình ([ADR-0006](0006-flyway-va-du-lieu-theo-module.md)).
- Phụ thuộc một chiều `identity` ◀ `examdesign` ◀ `examination` ◀ `proctoring`.
- Access token sống 15 phút, server không lưu ([ADR-0029](0029-refresh-token-trong-cookie.md)).

## Quyết định

### Vai trò và trạng thái tài khoản

- Thêm vai trò **ADMIN**. Không đăng ký được qua form: `POST /api/auth/register` chỉ nhận STUDENT và TEACHER.
- Tài khoản có thêm **trạng thái** (`identity_user.status`):
  - `ACTIVE`: dùng bình thường.
  - `PENDING`: giáo viên vừa đăng ký, chờ admin duyệt.
  - `LOCKED`: bị admin khóa, hoặc bị từ chối khi duyệt.
- Học sinh đăng ký là `ACTIVE` ngay. Giáo viên đăng ký là `PENDING`. Tài khoản đã có trước khi thêm cột đều là `ACTIVE`.
- Đăng nhập: kiểm tra mật khẩu trước, đúng mật khẩu mới báo trạng thái, để không lộ username nào đang chờ duyệt. `PENDING` trả `403 ACCOUNT_PENDING`, `LOCKED` trả `403 ACCOUNT_LOCKED`.
- Làm mới phiên: tài khoản không còn `ACTIVE` thì trả `401 REFRESH_TOKEN_INVALID`.

### Admin đầu tiên

- Đặt `ADMIN_USERNAME` và `ADMIN_PASSWORD` (tùy chọn `ADMIN_FULL_NAME`). Lúc khởi động, nếu database **chưa có ADMIN nào** thì tạo tài khoản này. Đã có ADMIN thì không làm gì, nên đổi mật khẩu trong `.env` sau đó không có tác dụng.
- Username đã tồn tại với vai trò khác thì không động vào, chỉ ghi cảnh báo vào log.
- Thiếu một trong hai biến thì bỏ qua (CI và test không cần admin).

### Admin làm được gì

**Quản lý tài khoản** (module `identity`):
- Danh sách người dùng, phân trang, lọc theo vai trò và trạng thái, tìm theo username hoặc họ tên.
- Duyệt giáo viên: `PENDING` sang `ACTIVE`. Từ chối: `PENDING` sang `LOCKED`.
- Khóa, mở khóa. Khóa thì thu hồi mọi refresh token của người đó; access token đã cấp vẫn dùng được tối đa 15 phút.
- Không đổi vai trò: đề, kỳ thi, bài làm gắn với vai trò của tài khoản, nên ai cần vai trò khác thì tạo tài khoản mới.
- Đặt lại mật khẩu: admin nhập mật khẩu mới (cùng luật như khi đăng ký), mọi refresh token của người đó bị thu hồi.
- Mọi người dùng, kể cả admin, tự đổi mật khẩu bằng `PUT /api/users/me/password` (nhập mật khẩu hiện tại). Mọi phiên bị thu hồi, phiên đang dùng nhận refresh token mới nên không bị đăng xuất.
- Admin không khóa, không từ chối chính mình, để hệ thống không mất admin cuối cùng.

**Xem mọi đề thi và kỳ thi**, chỉ đọc:
- `examdesign`: danh sách đề của mọi giáo viên (tìm theo tên, lọc theo giáo viên), xem chi tiết một đề.
- `examination`: danh sách kỳ thi của mọi giáo viên (lọc theo trạng thái, tìm theo tên hoặc mã), xem chi tiết một kỳ thi.
- Tên giáo viên lấy qua `IdentityApi.findUsers`, đúng chiều phụ thuộc.
- Trang tổng quan gọi ba endpoint đếm số liệu, mỗi module một endpoint: số người dùng theo vai trò và trạng thái, số đề, số kỳ thi theo trạng thái.

Admin không sửa đề, không mở, đóng hay hủy kỳ thi của giáo viên.

### Đặt code ở đâu

- **Mỗi module tự có endpoint admin cho dữ liệu của mình**, dưới tiền tố `/api/admin/<tài nguyên>`: `identity` có `/api/admin/users`, `examdesign` có `/api/admin/exams`, `examination` có `/api/admin/sessions`. Không thêm module, không đổi chiều phụ thuộc.
- `SecurityConfig` cho `/api/admin/**` chỉ ADMIN. Endpoint của giáo viên vẫn chỉ TEACHER: admin không dùng chung endpoint với giáo viên, vì các endpoint đó luôn lọc theo người đang đăng nhập.
- Giao diện: trang `/admin` có layout riêng như `/teacher` và `/student`.

## Phương án đã cân nhắc

- **Module `administration` thứ năm, gọi các `*Api`:** gom code admin một chỗ, nhưng mỗi `*Api` phải mở thêm nhiều hàm chỉ admin dùng, và module mới phải phụ thuộc vào cả bốn module.
- **Cho ADMIN dùng chung endpoint của giáo viên, bỏ lọc theo người đăng nhập khi là ADMIN:** ít endpoint hơn, nhưng mỗi service phải rẽ nhánh theo vai trò, dễ lộ dữ liệu khi quên một chỗ.
- **Tạo admin đầu tiên bằng migration:** mật khẩu (dù đã băm) nằm trong repo và giống nhau ở mọi môi trường.
- **Tạo admin bằng lệnh SQL thủ công:** không thêm code, nhưng phải tự băm BCrypt và dễ làm sai khi triển khai.
- **Kiểm tra trạng thái tài khoản ở mỗi request** để khóa có hiệu lực ngay: mỗi request phải đọc database, mất lợi thế của JWT ([ADR-0029](0029-refresh-token-trong-cookie.md)).

## Hệ quả

- (+) Không còn ai tự làm giáo viên được; có người xử lý tài khoản khi có sự cố.
- (+) Admin xem được toàn bộ đề và kỳ thi mà không chạm vào luồng của giáo viên.
- (−) Giáo viên mới phải chờ duyệt mới dùng được hệ thống.
- (−) Khóa có hiệu lực chậm nhất sau 15 phút.
- (−) Mỗi module có thêm controller admin; số liệu tổng quan cần ba request.
- Xem lại khi cần nhật ký thao tác của admin, phân quyền admin chi tiết hơn, hoặc admin can thiệp vào kỳ thi.
