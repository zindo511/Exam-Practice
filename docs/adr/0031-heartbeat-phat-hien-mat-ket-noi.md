# ADR-0031: Heartbeat HTTP phát hiện mất kết nối và câu học sinh đang xem

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-09
- **Liên quan:** Thay thế một phần [ADR-0019](0019-mvp-khong-co-heartbeat.md); giữ nguyên [ADR-0012](0012-mat-ket-noi-khong-tu-dong-xu-ly.md) và [ADR-0022](0022-che-do-giam-sat-cua-ky-thi.md).

## Bối cảnh

Trong bản MVP ([ADR-0019](0019-mvp-khong-co-heartbeat.md)), hệ thống chưa có heartbeat nên trên màn giám sát giáo viên không biết học sinh nào đang bị rớt mạng, đóng tab đột ngột, hay trình duyệt bị chặn toàn bộ request tới `/api/proctor/**`. Tuy nhiên, yêu cầu vẫn phải tuân thủ:

- Không biến rớt mạng thành vi phạm gian lận ([ADR-0012](0012-mat-ket-noi-khong-tu-dong-xu-ly.md)): hệ thống chỉ báo trạng thái để giáo viên nắm tình hình và chủ động cộng giờ nếu cần, không tự khóa bài hay ghi vào nhật ký vi phạm `proctor_event`.
- Không kéo theo hạ tầng mới (WebSocket, Redis, hay job nền quét từng phút) để giữ đơn giản cho modular monolith hiện tại.
- Tôn trọng công tắc giám sát của kỳ thi ([ADR-0022](0022-che-do-giam-sat-cua-ky-thi.md)): khi tắt giám sát thì dừng luôn việc theo dõi kết nối.
- Giáo viên muốn biết thêm học sinh đang mở câu số mấy để hỗ trợ kịp thời khi lớp gặp sự cố.

## Quyết định

1. **Endpoint heartbeat bằng HTTP:** `POST /api/proctor/attempts/{attemptId}/heartbeat` (quyền `STUDENT`), body JSON tùy chọn `{ "currentQuestion": <1..100> }`, trả về `204 No Content`.
   - Service kiểm tra quyền sở hữu bài làm qua `ExaminationApi.findAttemptOfStudent(attemptId, studentId)` (không thuộc học sinh → `ATTEMPT_NOT_FOUND`).
   - Nếu bài làm không còn `IN_PROGRESS` hoặc kỳ thi đang tắt giám sát (`proctored = false`) thì bỏ qua im lặng (giống `StudentEventService.report`), không báo lỗi.
2. **Bảng riêng `proctor_presence` trong module `proctoring`:**
   - Khóa chính `attempt_id BIGINT PRIMARY KEY` (ID của `exam_attempt`, không foreign key — [ADR-0007](0007-flat-id-linking.md)), kèm `session_id`, `student_id`, `last_seen_at TIMESTAMPTZ NOT NULL`, `current_question INTEGER` (`CHECK (current_question IS NULL OR current_question >= 1)`), và index `(session_id)`.
   - Mỗi nhịp heartbeat thực hiện **UPSERT** (`INSERT ... ON CONFLICT (attempt_id) DO UPDATE`) cập nhật `last_seen_at = now` và `current_question`. Một bài làm chỉ tốn đúng 1 dòng cố định trong suốt kỳ thi, không phình bảng và không ghi vào `proctor_event`.
3. **Nhịp gửi phía trình duyệt (`TakeExam`):**
   - Chỉ chạy khi `proctored === true` và bài chưa hết giờ (`!timeUp`).
   - Gửi ngay một nhịp lúc vào màn làm bài, sau đó gửi mỗi **15 giây** bằng `setInterval`, kèm thứ tự câu đang mở (từ 1). Khi học sinh đổi câu, gửi bổ sung một nhịp sau **debounce 400ms** (không reset nhịp 15 giây) để "Đang xem câu X" cập nhật theo kịp cột "Đã làm" mà không spam request khi bấm chuyển câu liên tiếp.
   - Gửi thêm một nhịp ngay khi sự kiện `online` hoặc `visibilitychange` (trở về `visible`) xảy ra để màn giám sát cập nhật `ONLINE` tức thì khi học sinh nối lại mạng.
   - Lỗi mạng bị nuốt im lặng (không hiện lỗi làm phiền học sinh); chính việc vắng nhịp là tín hiệu mất kết nối ở phía server.
4. **Tính trạng thái kết nối lúc đọc (`ProctorPresence.statusOf`), không cần job nền:**
   - Khi `MonitorService` ghép bảng giám sát (mỗi 5 giây), nếu `session.proctored() == true`, đọc `proctor_presence` của cả kỳ thi bằng 1 truy vấn `findBySessionId`.
   - Nếu `!proctored` hoặc bài không còn `IN_PROGRESS`: `connectionStatus = null`, `lastSeenAt = null`, `currentQuestion = null`.
   - Nếu đã từng có heartbeat: so `now - last_seen_at` với ngưỡng **45 giây** (3 nhịp liên tiếp). Nếu `<= 45s` → `ONLINE`, nếu `> 45s` → `OFFLINE`.
   - Nếu chưa từng có heartbeat nào: lấy `attempt.startedAt()` làm mốc ân hạn 45 giây cho nhịp đầu tiên; quá 45 giây vẫn chưa nhận được tín hiệu nào → `OFFLINE` (phát hiện trường hợp rớt mạng ngay lúc bắt đầu hoặc chặn toàn bộ `/api/proctor/**`).
5. **Màn hình giám sát (`MonitorPage`):**
   - Hiển thị trạng thái `Trực tuyến` / `Mất kết nối` kèm thời gian mất tín hiệu (tính theo giờ server) ngay dưới trạng thái bài làm, câu đang xem trong cột tiến độ, nút lọc `Mất kết nối`, cảnh báo tổng hợp và chi tiết tín hiệu trong bảng nhật ký bên phải.
   - Khi kỳ thi tắt giám sát, ẩn bộ lọc và thông tin kết nối.

## Phương án đã cân nhắc

- **WebSocket / STOMP giữ kết nối lâu dài:** phát hiện rớt mạng nhanh hơn (vài giây), nhưng phải xử lý reconnect, auth trên handshake, stateful connection khi scale ngang và phức tạp hóa triển khai. Với quy mô lớp học và ngưỡng 45 giây, HTTP heartbeat đơn giản hơn nhiều.
- **Ghi sự kiện `DISCONNECTED` / `RECONNECTED` vào `proctor_event` bằng job nền:** dễ tạo vi phạm oan khi trình duyệt hãm `setInterval` ở tab nền, máy tiết kiệm pin hoặc mạng chập chờn vài giây; làm loãng nhật ký vi phạm thật (`TAB_HIDDEN`, `FULLSCREEN_EXIT`, `FOCUS_LOST`) và phải thêm scheduler quét định kỳ.
- **Tạo thêm bảng lưu lịch sử mất kết nối:** chưa cần thiết ở giai đoạn hiện tại; giáo viên chủ yếu cần biết ai đang mất mạng ngay lúc thi để hỗ trợ hoặc cộng giờ.

## Hệ quả

- (+) Giáo viên nhận biết học sinh rớt mạng hoặc chặn `/api/proctor/**` trong vòng ~45 giây, thấy học sinh đang dừng ở câu nào, mà không ghi vi phạm oan.
- (+) Tải rất nhẹ: một lớp 50 học sinh gửi ~3,3 request/giây, mỗi request chỉ upsert 1 dòng theo primary key; màn giám sát chỉ thêm 1 query `WHERE session_id = ?` khi kỳ thi bật giám sát.
- (+) Không cần job nền, không phụ thuộc đồng hồ máy học sinh hay máy giáo viên (mọi mốc thời gian đều dùng giờ server).
- (−) Độ trễ phát hiện mất kết nối tối đa ~45 giây (cộng tối đa 5 giây chu kỳ polling của màn giám sát); chưa lưu lịch sử số lần rớt mạng sau khi bài kết thúc.
- (−) Chưa phát hiện mở cùng một bài thi trên nhiều tab/thiết bị; sẽ tách thành một quyết định riêng khi có nhu cầu.
