# Use case chi tiết

Sơ đồ use case tổng quan và bảng mô tả nằm ở [README mục 3](../README.md#3-core-features-tính-năng-cốt-lõi). Tài liệu này phân rã ba use case chính: mỗi giao diện người dùng phải thao tác là một use case con. Bước bắt buộc là `<<include>>`, bước tùy chọn mở ra từ giao diện trước là `<<extend>>`. Mỗi actor đăng nhập qua use case riêng (`HS đăng nhập`, `GV đăng nhập`) kế thừa `Đăng nhập`.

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
