# ADR-0022: Kỳ thi có chế độ giám sát bật, tắt được bất cứ lúc nào

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-11-30 (cập nhật 2026-12-24: che đề khi chưa toàn màn hình)

## Bối cảnh

Mọi kỳ thi đều bị giám sát: bài làm hiện toàn màn hình, rời tab và thoát toàn màn hình bị ghi là vi phạm. Với bài kiểm tra ở nhà, bài ôn tập hay khi học sinh làm trên điện thoại, việc này chỉ làm phiền học sinh và tạo nhiều cảnh báo vô nghĩa cho giáo viên. Giáo viên cũng có thể cần đổi ý giữa giờ thi, ví dụ tắt giám sát khi máy của cả lớp gặp sự cố toàn màn hình.

## Quyết định

- **Cờ `proctored` ở kỳ thi** (`exam_session.proctored`), không ở đề: cùng một đề có thể dùng để thi có giám sát và để ôn tập không giám sát. Mặc định là có; kỳ thi tạo trước khi có cột này giữ cách cũ.
- **Đổi được bất cứ lúc nào**, kể cả khi học sinh đang làm bài (`PUT /api/exam/sessions/{id}/proctored`), giống cài đặt xem kết quả.
- **Không có cơ chế bật tắt riêng.** Đoạn code giám sát đã có chỉ thêm điều kiện đọc cờ đúng lúc nó chạy:
  - Phòng chờ: chỉ vào toàn màn hình khi bấm "Bắt đầu" nếu kỳ thi có giám sát.
  - Màn làm bài đọc cờ trong bài làm, được tải lại mỗi 15 giây sẵn có. Cờ đổi thì effect chạy lại: bật thì nghe rời tab, thoát toàn màn hình và che đề khi chưa toàn màn hình; tắt thì gỡ listener rồi thoát toàn màn hình.
  - `proctoring` đọc cờ qua `AttemptRef` của `ExaminationApi` mỗi khi nhận sự kiện. Kỳ thi đang tắt giám sát thì **bỏ qua im lặng**, như sự kiện của bài đã kết thúc: sự kiện có thể đến ngay sau lúc giáo viên tắt, trước khi màn làm bài biết.
- **Có giám sát mà chưa toàn màn hình thì không hiện đề.** Màn làm bài thay đề bằng màn chắn có nút vào toàn màn hình, kể cả khi tải lại trang hay mở từ link; đồng hồ vẫn chạy và hết giờ vẫn tự nộp.
  - Trình duyệt không hỗ trợ toàn màn hình (iPhone) thì không che, nếu không học sinh không thi được. Có hỗ trợ mà vẫn không vào được thì giáo viên tắt giám sát.
  - Chỉ chặn ở giao diện: đề đã tải về trình duyệt, nên người rành kỹ thuật vẫn đọc được.
- **Vi phạm đã ghi không bị ẩn khi tắt.** Màn giám sát vẫn hiện số vi phạm và nhật ký, chỉ thêm nhãn "Không giám sát" và một dòng báo đang tắt.
- **Cộng giờ và khóa bài không phụ thuộc chế độ**: đó là quản lý bài làm, không phải chống gian lận.
- Chiều phụ thuộc giữ nguyên ([ADR-0004](0004-public-api-va-chieu-phu-thuoc.md)): `examination` chỉ trả thêm cờ trong DTO, không biết `proctoring`.

## Phương án đã cân nhắc

- **Cờ ở đề:** muốn dùng một đề cho cả thi và ôn tập thì phải nhân bản đề.
- **Chỉ đổi được khi kỳ thi chưa mở:** tránh trường hợp học sinh lúc bị ghi lúc không, nhưng giáo viên không xử lý được sự cố giữa giờ.
- **Trả lỗi 409 khi nhận sự kiện của kỳ thi tắt giám sát:** thêm một mã lỗi mà frontend vẫn phải bỏ qua, vì sự kiện gửi đúng lúc vừa tắt là chuyện bình thường.
- **Chỉ cảnh báo khi chưa toàn màn hình (cách ban đầu):** tải lại trang rồi làm bài ngoài toàn màn hình thì không bị ghi vi phạm mà vẫn đọc được đề.
- **Ẩn cột vi phạm khi tắt:** giáo viên tắt giám sát thì không thấy vi phạm đã xảy ra nữa.
- **Đẩy thay đổi xuống học sinh ngay (WebSocket, SSE):** MVP chỉ dùng polling ([ADR-0019](0019-mvp-khong-co-heartbeat.md)); chậm tối đa 15 giây là chấp nhận được.

## Hệ quả

- (+) Một đề dùng được cho cả thi và ôn tập; giáo viên xử lý được sự cố giữa giờ.
- (+) Không thêm tiến trình chạy ngầm hay mã lỗi mới.
- (−) Đổi giữa giờ thì học sinh chậm tối đa 15 giây mới theo.
- (−) Hai học sinh làm cùng một việc có thể người bị ghi, người không, tùy lúc giáo viên đổi. Hệ thống không tự phạt ([ADR-0012](0012-mat-ket-noi-khong-tu-dong-xu-ly.md)) nên giáo viên tự cân nhắc.
- (−) Chưa ghi lại lúc giáo viên đổi chế độ, vì `examination` không ghi vào nhật ký của `proctoring`.
- Xem lại khi: giáo viên cần biết đã đổi chế độ lúc nào, hoặc cần thêm mức giám sát khác (ví dụ chỉ ghi, không bắt toàn màn hình).
