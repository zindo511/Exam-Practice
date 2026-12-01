# ADR-0024: Phòng chờ nhận tin kỳ thi mở qua SSE thay cho polling

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-01
- **Liên quan:** [ADR-0010](0010-tham-gia-bang-ma-ky-thi.md) (phòng chờ), [ADR-0019](0019-mvp-khong-co-heartbeat.md) (polling, WebSocket sau MVP)

## Bối cảnh

Phòng chờ hỏi `GET /api/exam/my-sessions/{id}` mỗi 5 giây để biết khi nào kỳ thi mở, kể cả khi kỳ thi còn vài ngày mới mở. Học sinh có thể thấy nút "Bắt đầu làm bài" trễ tới 5 giây so với lúc giáo viên mở, và mỗi học sinh tốn khoảng 12 request mỗi phút để hầu như luôn nhận về cùng một câu trả lời.

Phòng chờ chỉ cần biết **một** việc từ server: kỳ thi đã mở (hoặc bị hủy). Dữ liệu chỉ đi một chiều, từ server xuống.

Ràng buộc:
- JWT gửi qua header `Authorization` ([ADR-0020](0020-giao-dien-react-chia-theo-cum.md)); `EventSource` của trình duyệt không đặt được header.
- Ứng dụng chạy một instance (ảnh lưu trên ổ đĩa, [ADR-0023](0023-anh-cau-hoi-luu-tren-o-dia.md)).
- Không có event giữa module ([ADR-0011](0011-giam-sat-hoi-qua-examination-api.md)).

## Quyết định

- **Phòng chờ dùng Server-Sent Events.** Trang tải thông tin kỳ thi một lần, rồi mở `GET /api/exam/my-sessions/{id}/events` (`text/event-stream`) và chờ. Không còn polling ở phòng chờ.
- **Sự kiện:** `exam_opened` khi kỳ thi mở (giáo viên mở sớm hoặc job mở theo giờ), `exam_cancelled` khi kỳ thi bị hủy. Sự kiện chỉ là tín hiệu; trình duyệt nhận được thì tải lại thông tin kỳ thi một lần (cần thời lượng làm bài, chỉ có sau khi mở). Gửi xong server đóng stream, vì phòng chờ không cần nghe gì thêm.
- **Không sót sự kiện:** server đăng ký kết nối trước, rồi mới đọc trạng thái kỳ thi. Kỳ thi đã không còn `SCHEDULED` thì gửi ngay sự kiện tương ứng (`exam_closed` nếu đã đóng) rồi đóng stream. Vì vậy mở lại kết nối sau khi rớt mạng cũng không cần hỏi thêm.
- **Gửi sau khi commit:** sự kiện chỉ gửi khi transaction mở hay hủy kỳ thi đã commit, để request tải lại của trình duyệt chắc chắn thấy trạng thái mới.
- **Giữ kết nối:** mỗi 25 giây server gửi một dòng chú thích (`: ping`) để proxy không cắt kết nối im lặng (nginx mặc định cắt sau 60 giây) và để phát hiện kết nối đã chết. Mỗi stream sống tối đa 30 phút; hết hạn thì trình duyệt tự mở lại.
- **Xác thực:** trình duyệt đọc stream bằng `fetch`, gửi JWT qua header như mọi API khác. Spring Security không đổi, chỉ cho phép lượt dispatch `ASYNC` của Servlet (lượt này chạy lại bộ lọc khi stream kết thúc, đã được xác thực ở request đầu). Stream rớt thì trình duyệt tự mở lại, chờ tăng dần từ 2 tới 30 giây.
- **Tab "Sắp tới" của "Kỳ thi của tôi" cũng bỏ polling**, không dùng SSE và không hẹn giờ: danh sách chỉ tải khi vào trang, khi quay lại tab, và sau khi tham gia, bắt đầu hay nộp bài. Ngồi yên trên danh sách thì thẻ không tự đổi theo giờ. Vì vậy kỳ thi chưa mở hay đang mở đều có nút **"Vào phòng chờ"** (đang mở thì nút nổi bật): tên nút luôn đúng nơi sẽ tới dù thẻ hiện trạng thái cũ, và phòng chờ cho biết trạng thái thật ngay lập tức.
- **Danh sách kết nối giữ trong bộ nhớ** của module `examination`, theo từng kỳ thi. Chạy nhiều instance thì phải chuyển tin giữa các instance (Postgres `LISTEN/NOTIFY` hoặc Redis), cần ADR mới.

## Phương án đã cân nhắc

- **Giữ short polling, hỏi thưa hơn khi còn xa giờ mở:** ít việc nhất, nhưng vẫn trễ và vẫn hỏi lặp lại.
- **Long polling:** hợp với việc chờ đúng một sự kiện, nhưng mỗi lần hết hạn phải gửi lại request kèm header, và vẫn cần cùng danh sách kết nối như SSE.
- **WebSocket:** hai chiều và phát hiện mất kết nối tốt hơn, nhưng phòng chờ không cần gửi gì lên; cần thêm thư viện, cấu hình và cách xác thực riêng. Để dành cho việc phát hiện mất kết nối (ADR-0019).
- **`EventSource` với token trên URL:** có sẵn tự kết nối lại, nhưng token có thể lộ trong log truy cập, và phải thêm bộ lọc đọc token từ query.
- **Thư viện `@microsoft/fetch-event-source`:** đủ tính năng, nhưng thêm phụ thuộc cho một việc chỉ vài chục dòng.

## Hệ quả

- (+) Học sinh thấy nút "Bắt đầu làm bài" gần như ngay khi kỳ thi mở; phòng chờ không còn request lặp lại.
- (+) Không cần thư viện mới ở cả backend lẫn frontend.
- (−) Mỗi học sinh ở phòng chờ giữ một kết nối mở; Tomcat xử lý bất đồng bộ nên không chiếm thread.
- (−) Proxy đứng trước ứng dụng phải không gom (buffer) response `text/event-stream`, và timeout đọc phải dài hơn 25 giây.
- (−) Khi kỳ thi đã mở mà học sinh chưa bắt đầu, phòng chờ không tự cập nhật nữa (ví dụ kỳ thi đóng); bấm "Bắt đầu" lúc đó sẽ báo lỗi và trang tải lại.
- (−) Chưa chạy được nhiều instance (xem trên).
