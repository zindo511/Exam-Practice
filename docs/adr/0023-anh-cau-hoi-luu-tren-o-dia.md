# ADR-0023: Ảnh câu hỏi lưu thành file trên ổ đĩa, đọc qua đường dẫn không cần đăng nhập

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-11-30

## Bối cảnh

Đề toán, lý, hóa cần hình: biểu đồ, hình học, hình vẽ bằng TikZ. KaTeX ([ADR-0021](0021-cong-thuc-toan-latex-katex.md)) chỉ hiển thị công thức, không vẽ được TikZ. Biên dịch TikZ cần TeX thật; dù biên dịch ở đâu thì kết quả cũng là một ảnh, nên trước hết hệ thống cần lưu và hiện được ảnh của câu hỏi.

Ràng buộc:
- Câu hỏi được chụp vào kỳ thi lúc mở ([ADR-0003](0003-snapshot-de-khi-mo-ky-thi.md)); giáo viên đổi ảnh sau đó không được làm đổi đề đang thi.
- Token đăng nhập nằm trong `sessionStorage` và chỉ được gắn vào request gọi bằng JS ([ADR-0020](0020-giao-dien-react-chia-theo-cum.md)); thẻ `<img>` không gửi được token.
- Bảng chỉ được mang tiền tố của 4 module ([ADR-0006](0006-flyway-va-du-lieu-theo-module.md)), nên không có chỗ cho một bảng ảnh dùng chung.

## Quyết định

- **Mỗi câu hỏi tối đa một ảnh**, hiện dưới nội dung câu, trên các lựa chọn. Cột `image_key` (có thể rỗng) ở `design_question` và `exam_session_question`.
- **File lưu trên ổ đĩa** qua interface `FileStorage` trong `shared`; bản đầu ghi vào thư mục `STORAGE_DIR` (mặc định `./data/uploads`). Thư mục này là dữ liệu như database: đặt ngoài thư mục code, giữ qua mỗi lần deploy, sao lưu cùng database. Chuyển sang S3 thì viết bản cài đặt khác của interface.
- **Key là UUID ngẫu nhiên cộng đuôi** (ví dụ `3f2a…c91.svg`). Key gửi lên phải đúng dạng này, nên không trỏ ra ngoài thư mục lưu.
- **File không bao giờ bị sửa hay ghi đè.** Đổi ảnh là tải file mới với key mới. Nhờ vậy bản chụp đề chỉ cần chép key, không chép file.
- **Tải lên:** `POST /api/design/images` (giáo viên), nhận PNG, JPEG, WebP, SVG, tối đa 2 MB. Loại ảnh xét theo nội dung file, không theo tên hay `Content-Type` trình duyệt gửi. Lưu câu hỏi thì kiểm tra key đúng dạng và file đã có.
- **Đọc:** `GET /api/files/{key}` **không cần đăng nhập**. Key không đoán được (122 bit ngẫu nhiên), nên có đường dẫn mới xem được ảnh. Response được cache một năm (`immutable`), nên màn làm bài tải lại định kỳ cũng không tải lại ảnh.
- **SVG có thể chứa script.** Hiện qua `<img>` thì trình duyệt không chạy; mở thẳng đường dẫn thì có thể chạy, nên response luôn có `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox` và `X-Content-Type-Options: nosniff`.
- **Hình TikZ:** giáo viên biên dịch ra SVG (Overleaf hoặc TeX trên máy) rồi tải lên. Biên dịch TikZ trên server là bước sau nếu cần, dùng lại phần lưu ảnh này.
- **Chưa dọn file thừa** (ảnh tải lên rồi không lưu câu, ảnh cũ sau khi đổi).

## Phương án đã cân nhắc

- **Lưu ảnh trong PostgreSQL (`bytea`):** sao lưu một chỗ, nhưng database phình nhanh, và bảng ảnh dùng chung không có module nào sở hữu.
- **Đọc ảnh cần đăng nhập, frontend tải bằng JS rồi hiện từ blob:** kín hơn, nhưng mọi chỗ hiện ảnh phải thêm code tải, và không dùng được cache của trình duyệt.
- **Chép file khi mở kỳ thi:** không cần nếu file không bao giờ bị sửa; chỉ làm tốn ổ đĩa.
- **Ảnh chèn giữa đoạn chữ hoặc trong từng lựa chọn:** linh hoạt hơn nhưng phải có cú pháp riêng trong text và trình hiển thị phức tạp hơn; đề trắc nghiệm thường chỉ cần một hình cho cả câu.
- **Biên dịch TikZ trong trình duyệt (WebAssembly):** không cần TeX trên server nhưng file tải nặng, chậm, và chỉ hỗ trợ một phần thư viện TikZ.

## Hệ quả

- (+) Đề có hình dùng được ngay, kể cả hình TikZ đã biên dịch; bản chụp đề giữ đúng hình lúc mở kỳ thi.
- (+) Màn làm bài tải ảnh một lần nhờ cache.
- (−) Ai có đường dẫn ảnh thì xem được ảnh, kể cả khi đã đăng xuất. Ảnh không chứa đáp án, và học sinh chỉ thấy đường dẫn khi đề đã mở.
- (−) Phải sao lưu thêm thư mục ảnh; mất thư mục là câu hỏi mất hình.
- (−) File thừa tích lại trên ổ đĩa cho tới khi có job dọn.
- (−) Nhập nhiều câu bằng cách dán text chưa kèm được ảnh.
- Xem lại khi: chạy nhiều máy backend (khi đó cần S3 hoặc ổ dùng chung), cần ảnh trong lựa chọn, hoặc giáo viên dùng TikZ nhiều đến mức cần server tự biên dịch.
