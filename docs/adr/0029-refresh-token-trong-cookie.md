# ADR-0029: Access token 15 phút, refresh token xoay vòng trong cookie httpOnly

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-08
- **Liên quan:** [ADR-0015](0015-lay-nguoi-dang-nhap-qua-authentication-principal.md) (nội dung JWT), [ADR-0020](0020-giao-dien-react-chia-theo-cum.md) (token ở sessionStorage; ADR này thay phần đó), [ADR-0024](0024-sse-cho-phong-cho.md) (SSE gửi JWT qua header)

## Bối cảnh

Trước đây đăng nhập chỉ cấp một JWT sống 24 giờ. Server không lưu token, nên đăng xuất chỉ là giao diện xóa token khỏi sessionStorage. Token đã lộ (ví dụ trên máy dùng chung ở trường) vẫn gọi được API tới hết 24 giờ, và không có cách nào thu hồi.

Ràng buộc:
- Bài thi có thể dài tới 300 phút. Token không được hết hạn giữa chừng làm học sinh mất bài.
- Kiểm tra JWT ở mỗi request phải nhanh, không đọc database.
- Giao diện và API chung một địa chỉ: Vite proxy lúc phát triển, nginx khi chạy thật.

## Quyết định

- **Hai loại token:**
  - **Access token:** vẫn là JWT như cũ (`sub`, `role`). Sống **15 phút** (`JWT_ACCESS_TOKEN_TTL`), gửi qua header `Authorization`. Server vẫn không lưu. Giao diện chỉ giữ token **trong bộ nhớ** (biến JavaScript), không lưu vào sessionStorage hay localStorage, để script lạ không đọc lại được từ storage.
  - **Refresh token:** chuỗi ngẫu nhiên 256 bit, sống **24 giờ** (`REFRESH_TOKEN_TTL`). Database chỉ lưu SHA-256 của token (bảng `identity_refresh_token`), nên đọc được database cũng không dùng được token.
- **Refresh token nằm trong cookie** `refresh_token`: `HttpOnly` (JavaScript không đọc được, XSS không lấy được), `SameSite=Strict`, `Path=/api/auth`, `Secure` (tắt được bằng `REFRESH_TOKEN_COOKIE_SECURE=false` khi chạy HTTP không phải localhost).
- **Endpoint** (đều thuộc `/api/auth/**`, công khai):
  - `POST /api/auth/login`: trả access token trong body như cũ, kèm `Set-Cookie` refresh token.
  - `POST /api/auth/refresh`: đọc cookie, trả access token mới và đặt cookie mới.
  - `POST /api/auth/logout`: thu hồi refresh token trong cookie và xóa cookie; trả 204. Không có cookie hay token đã hết hạn vẫn trả 204.
- **Xoay vòng:** mỗi lần làm mới, refresh token cũ bị thu hồi và token mới được cấp, hạn tính lại 24 giờ từ lúc đó. Vì vậy người dùng chỉ phải đăng nhập lại khi không dùng quá 24 giờ.
- **Dùng lại token đã thu hồi** thì coi như token bị đánh cắp: thu hồi mọi refresh token còn hiệu lực của người đó, trả `401 REFRESH_TOKEN_INVALID`. Mọi thiết bị của người đó phải đăng nhập lại.
- **Dọn bảng:** mỗi lần cấp refresh token cho một người, xóa các token đã hết hạn của người đó. Không cần job chạy định kỳ.
- **CSRF:** cookie `SameSite=Strict` nên trang của site khác không gửi kèm được cookie. Kẻ tấn công có gọi được `/refresh` cũng không đọc được response (CORS). Vì vậy vẫn tắt CSRF của Spring Security.
- **Giao diện:**
  - Mở trang (tải lại, tab mới) thì chưa có access token: gọi `/refresh` một lần để khôi phục phiên từ cookie, hiện màn chờ trong lúc đó. Không khôi phục được thì là chưa đăng nhập.
  - API trả `401 UNAUTHENTICATED` thì gọi `/refresh` một lần rồi gửi lại request. Nhiều request cùng hết hạn chỉ làm mới một lần. Các tab dùng chung cookie nên lần làm mới được khóa giữa các tab bằng Web Locks API, để hai tab không cùng gửi một refresh token rồi bị coi là dùng lại token.
  - Stream SSE cũng làm mới token khi nhận 401 rồi mở lại.
  - `/refresh` trả 401 thì về màn đăng nhập. Lỗi mạng hoặc 5xx thì giữ nguyên phiên, request sau sẽ thử lại.
  - Access token mới thuộc người khác (tab khác vừa đăng nhập tài khoản khác, ghi đè cookie) thì tab này về màn đăng nhập, không lặng lẽ đổi người.
  - Nút "Đăng xuất" gọi `/logout` rồi xóa token ở trình duyệt. Tự đăng xuất vì 401 thì không gọi `/logout`, vì cookie lúc đó có thể là của người khác.

## Phương án đã cân nhắc

- **Chỉ rút ngắn hạn JWT, không có refresh token:** người dùng phải đăng nhập lại mỗi 15 phút, không dùng được cho bài thi dài.
- **Access token ở sessionStorage** (như ADR-0020): tải lại trang không phải gọi `/refresh`, nhưng XSS đọc được token từ storage. Giữ trong bộ nhớ chỉ tốn thêm một request khi mở trang.
- **Refresh token trả trong body, lưu sessionStorage:** đơn giản hơn và mỗi tab một phiên riêng. Nhưng XSS đọc được refresh token, tức lấy được quyền dùng tài khoản tới 24 giờ.
- **Danh sách access token bị thu hồi (blacklist) hoặc `tokenVersion` trên tài khoản:** thu hồi được ngay, nhưng mọi request phải đọc database hoặc cache, mất lợi thế của JWT.
- **Refresh token là JWT không lưu server:** không thu hồi được khi đăng xuất, quay lại đúng vấn đề ban đầu.

## Hệ quả

- (+) Token lộ chỉ dùng được tối đa 15 phút; đăng xuất thu hồi được refresh token ở server.
- (+) Bài thi dài không bị đứt: giao diện tự làm mới, người dùng không thấy gì.
- (−) Đóng tab không còn là đăng xuất: cookie sống 24 giờ, kể cả sau khi đóng trình duyệt. Trên máy dùng chung phải bấm "Đăng xuất".
- (−) Mỗi lần mở trang tốn thêm một request `/refresh` trước khi hiện nội dung.
- (−) Cookie dùng chung mọi tab. Không còn đăng nhập hai tài khoản ở hai tab của cùng một trình duyệt: đăng nhập tài khoản thứ hai thì tab kia về màn đăng nhập khi access token hết hạn. Thử nhiều vai trò cùng lúc thì dùng cửa sổ ẩn danh hoặc trình duyệt khác.
- (−) Đăng xuất ở một tab thì các tab khác cùng trình duyệt cũng hết phiên, chậm nhất sau 15 phút.
- (−) Sau khi đăng xuất, access token đã cấp vẫn dùng được tới khi hết hạn (tối đa 15 phút).
- (−) Refresh chỉ chạy khi giao diện và API chung một địa chỉ. Muốn tách địa chỉ thì phải bật `allowCredentials` cho CORS và cân nhắc lại `SameSite`.
- Xem lại khi cần "đăng xuất khỏi mọi thiết bị", trang quản lý phiên, hoặc cần thu hồi access token ngay lập tức.
