# Use case chi tiết

Sơ đồ use case tổng quan và bảng mô tả nằm ở [README mục 3](../README.md#3-core-features-tính-năng-cốt-lõi). Tài liệu này phân rã các use case chính: mỗi giao diện người dùng phải thao tác là một use case con. Bước bắt buộc là `<<include>>`, bước tùy chọn mở ra từ giao diện trước là `<<extend>>`. Mỗi actor đăng nhập qua use case riêng (`HS đăng nhập`, `GV đăng nhập`) kế thừa `Đăng nhập`.

Nguồn PlantUML nằm trong [`docs/images/`](images/), tên `use-case-chi-tiet-*.puml`; sửa xong render lại PNG.

## 1. Làm bài thi (Học sinh)

![Use case chi tiết Làm bài thi: include đăng nhập, tham gia kỳ thi, chờ ở phòng chờ, bắt đầu làm bài, trả lời câu hỏi, nộp bài; xem kết quả và làm lại là extend](images/use-case-chi-tiet-lam-bai-thi.png)

- Bắt buộc: đăng nhập, tham gia kỳ thi, chờ ở phòng chờ tới khi kỳ thi mở, bắt đầu làm bài, trả lời câu hỏi, nộp bài
- **Tham gia kỳ thi** có hai cách: nhập mã 6 ký tự hoặc mở link `/join/<mã>`
- Sau khi nộp, học sinh có thể **xem kết quả bài làm**; từ đó **làm lại** nếu kỳ thi cho nhiều lần và còn mở
- Tự nộp khi hết giờ là việc của hệ thống nên không vẽ

## 2. Quản lý kỳ thi (Giáo viên)

![Use case chi tiết Quản lý kỳ thi: tạo kỳ thi (include chọn đề) và xem chi tiết kỳ thi extend quản lý kỳ thi; các thao tác trên kỳ thi extend xem chi tiết](images/use-case-chi-tiet-quan-ly-ky-thi.png)

- Từ danh sách kỳ thi, giáo viên **tạo kỳ thi** (bắt buộc chọn đề) hoặc mở **chi tiết một kỳ thi**
- Trên trang chi tiết: sao chép mã và link tham gia; sửa cài đặt (học sinh được xem gì, số lần làm bài, đảo câu, giám sát); mở sớm hoặc kết thúc sớm; hủy kỳ thi chưa mở; khóa hoặc mở lại việc cho học sinh vào thêm
- Mở và đóng kỳ thi đúng giờ là việc của hệ thống nên không vẽ

## 3. Giám sát kỳ thi (Giáo viên)

![Use case chi tiết Giám sát kỳ thi: include đăng nhập và chọn kỳ thi; lọc học sinh mất kết nối, xem nhật ký sự kiện, cộng thêm giờ, khóa bài là extend](images/use-case-chi-tiet-giam-sat-ky-thi.png)

- Bắt buộc: đăng nhập và chọn kỳ thi cần giám sát
- Trên màn giám sát, giáo viên tùy chọn: lọc học sinh mất kết nối, xem nhật ký sự kiện bất thường của một học sinh, **cộng thêm giờ** hoặc **khóa bài** của học sinh đó
- Sự kiện bất thường và heartbeat do trình duyệt học sinh tự gửi, không phải thao tác của actor nên không vẽ

## 4. Quản lý câu hỏi và Nhập câu hỏi hàng loạt (Giáo viên)

![Use case chi tiết Quản lý câu hỏi: tìm và thêm câu hỏi extend quản lý câu hỏi; sửa, xóa extend tìm; gắn hình extend thêm và sửa; nhập hàng loạt include dán text và xem trước](images/use-case-chi-tiet-quan-ly-cau-hoi.png)

- Từ ngân hàng câu hỏi, giáo viên **tìm câu hỏi** hoặc **thêm câu hỏi** mới (trắc nghiệm một hoặc nhiều đáp án, đúng sai, hoặc trả lời ngắn)
- Từ kết quả tìm, giáo viên **sửa** hoặc **xóa** một câu; khi thêm hoặc sửa có thể **gắn hình** (chọn file hoặc dán ảnh)
- **Nhập câu hỏi hàng loạt** bắt buộc qua hai bước: dán text theo định dạng quy ước, rồi xem trước để bỏ các câu bị đánh dấu trùng trước khi nhập

## 5. Quản lý đề thi (Giáo viên)

![Use case chi tiết Quản lý đề thi: quản lý thư mục, tìm đề, tạo đề extend quản lý đề thi; tạo đề include chọn câu hỏi; sửa, xóa, xem trước extend tìm đề; chọn câu, sắp thứ tự, chuyển thư mục extend sửa đề](images/use-case-chi-tiet-quan-ly-de-thi.png)

- Trên trang đề thi, giáo viên tùy chọn **quản lý thư mục** (tạo, đổi tên, xóa thư mục lồng nhau), **tìm đề thi** hoặc **tạo đề thi** mới; tạo đề bắt buộc chọn câu hỏi
- Từ kết quả tìm, giáo viên **sửa**, **xóa** hoặc **xem trước** một đề
- Khi sửa đề, giáo viên có thể chọn lại câu hỏi, sắp thứ tự câu hoặc chuyển đề sang thư mục khác

## 6. Quản lý người dùng và Duyệt giáo viên (Quản trị viên)

![Use case chi tiết Quản lý người dùng và Duyệt giáo viên: tìm, lọc người dùng extend quản lý người dùng; khóa, mở khóa, đặt lại mật khẩu extend tìm; duyệt giáo viên include xem giáo viên chờ duyệt; chấp nhận, từ chối extend xem giáo viên chờ duyệt](images/use-case-chi-tiet-quan-ly-nguoi-dung.png)

- **Quản lý người dùng**: tìm, lọc người dùng, rồi tùy chọn **khóa**, **mở khóa** hoặc **đặt lại mật khẩu** cho một người; không đổi được vai trò
- **Duyệt giáo viên**: bắt buộc xem danh sách giáo viên chờ duyệt, rồi **chấp nhận** hoặc **từ chối** từng người; bị từ chối thì tài khoản chuyển sang khóa
