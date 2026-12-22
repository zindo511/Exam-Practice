# ADR-0038: Module thông báo, nghe event của classroom và examination

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-22
- **Liên quan:** [ADR-0004](0004-public-api-va-chieu-phu-thuoc.md) (quy tắc event), [ADR-0006](0006-flyway-va-du-lieu-theo-module.md) (một transaction ghi một module), [ADR-0011](0011-giam-sat-hoi-qua-examination-api.md) (giám sát vẫn polling), [ADR-0017](0017-thu-lai-khi-xung-dot-optimistic-locking.md) (thử lại khi nộp bài), [ADR-0024](0024-sse-cho-phong-cho.md) (SSE), [ADR-0032](0032-lien-ket-email-va-quen-mat-khau-bang-otp.md) (gửi email), [ADR-0037](0037-lop-hoc-va-giao-ky-thi-cho-lop.md) (giao kỳ thi cho lớp)

## Bối cảnh

Học sinh chỉ biết được giao kỳ thi khi tự mở ứng dụng ra xem. Giáo viên phải mở từng kỳ thi, từng lớp mới biết có bài vừa nộp hay có người chờ duyệt. ADR-0037 đã ghi "thông báo khi được giao" là việc chưa làm.

Ràng buộc:
- `classroom` và `examination` là phần nghiệp vụ, không được phụ thuộc vào thông báo. Thông báo lỗi hoặc bị tắt thì giao kỳ thi, nộp bài và chấm điểm vẫn chạy.
- ADR-0004 đã định: module bên trái báo cho module bên phải bằng event, class event ở `<module>/event/`, bên nghe dùng `@TransactionalEventListener`. Đây là event đầu tiên giữa các module.
- Ứng dụng chạy một instance. Email đi qua gói SMTP miễn phí có hạn mức mỗi ngày, **dùng chung với mã OTP** lấy lại mật khẩu.

## Quyết định

### Module `notification`

```
identity ◀────┐
classroom ◀───┼── notification
examination ◀─┘
```

- `notification` dùng `IdentityApi`, `ClassroomApi` và các class event của `classroom`, `examination`. Không module nào phụ thuộc `notification`; `notification` không biết `examdesign` và `proctoring`. Thêm các luật này vào `ModuleBoundaryTest`.
- Bảng có tiền tố `notify_`, migration ở `db/migration/notification/`. Chưa module nào cần gọi nó nên chưa có `NotificationApi`.
- `app.notification.enabled=false` thì không nghe event và không gửi email; phần còn lại của ứng dụng không đổi.

### Khi nào gọi Api, khi nào phát event

Event **không thay thế Api**. Gọi Api đồng bộ vẫn là cách giao tiếp chính giữa các module (ADR-0004); các lời gọi hiện có giữ nguyên, kể cả `proctoring` hỏi `ExaminationApi` (ADR-0011).

- **Gọi Api** khi cần kết quả để làm tiếp: lấy dữ liệu, kiểm tra điều kiện, ra lệnh. Ví dụ `examination` hỏi `ClassroomApi` xem lớp có giao được không.
- **Phát event** khi chỉ báo việc đã xảy ra, cho module mà bên phát không được phụ thuộc, và nghiệp vụ vẫn đúng dù không ai nghe. Ví dụ `examination` báo đã giao kỳ thi.
- Bên nghe cần thêm dữ liệu thì gọi Api theo chiều phụ thuộc cho phép. Ví dụ `notification` gọi `ClassroomApi.findStudents`.

### Event

Là `record` bất biến, chỉ mang ID, tên và giờ, không mang entity hay kiểu nội bộ. Event nói **chuyện gì đã xảy ra**; ai nhận và nhận qua kênh nào do `notification` quyết định.

| Event | Phát khi | Dữ liệu |
|---|---|---|
| `ExamSessionAssignedEvent` | Tạo kỳ thi `CLASS`, hoặc thêm lớp vào kỳ thi | `sessionId`, `title`, `classroomIds`, `startAt`, `endAt` |
| `ExamSessionCancelledEvent` | Giáo viên hoặc job hủy kỳ thi | `sessionId`, `title`, `classroomIds`, `participantIds`, `startAt`, `endAt` |
| `ExamResultsPublishedEvent` | Đổi quyền xem kết quả từ `HIDDEN` sang giá trị khác | `sessionId`, `title`, `studentIds` có bài đã kết thúc |
| `AttemptFinishedEvent` | Bài chuyển `SUBMITTED` hoặc `EXPIRED` | `attemptId`, `sessionId`, `title`, `teacherId` |
| `ClassJoinRequestedEvent` | Học sinh xin vào lớp | `classroomId`, `classroomName`, `teacherId` |
| `ClassMembersApprovedEvent` | Giáo viên duyệt | `classroomId`, `classroomName`, `studentIds` |

- `classroomIds` của `ExamSessionAssignedEvent` chỉ gồm lớp **mới thêm**; không có lớp mới thì không phát. Một event cho cả danh sách lớp, để học sinh thuộc hai lớp không bị báo hai lần.
- `ClassMembersApprovedEvent` chỉ gồm người **vừa** thành thành viên, không gồm người đã ở trong lớp.
- Khóa bài (`LOCKED`) không phát event: giáo viên tự khóa thì không cần báo lại cho mình.
- Từ chối hoặc xóa khỏi lớp, bỏ lớp khỏi kỳ thi: không báo.

### Phát và nghe

- Bên phát gọi `ApplicationEventPublisher` **trong transaction** nghiệp vụ. Event phát ngoài transaction sẽ bị bỏ qua im lặng.
- Bên nghe dùng `@TransactionalEventListener(phase = AFTER_COMMIT)` kèm `@Async`, ghi trong transaction riêng của `notification`. Rollback thì không có thông báo; lần thử lại khi nộp bài (ADR-0017) không tạo thông báo trùng.
- **Phải bất đồng bộ.** Lúc `AFTER_COMMIT` chạy, request vẫn giữ kết nối database cũ. Bên nghe chạy đồng bộ sẽ xin thêm một kết nối nữa; cả lớp nộp bài cùng lúc thì các request có thể chờ nhau tới khi cạn pool.
- Executor riêng cho thông báo trong ứng dụng (`notify-in-app-`), có 2 thread để không giành kết nối với request, và chờ việc đang dở khi ứng dụng tắt bình thường.
- Lỗi ở bên nghe được ghi log, không thử lại.

**Chấp nhận có thể mất thông báo** khi ứng dụng chết, hoặc database lỗi, giữa lúc commit nghiệp vụ và lúc ghi xong thông báo. Thông báo không phải nguồn dữ liệu gốc: kỳ thi vẫn hiện ở "Kỳ thi của tôi", bài nộp vẫn ở bảng điểm.

### Ai nhận gì

| Loại | Người nhận | Trong ứng dụng | Email |
|---|---|---|---|
| `EXAM_ASSIGNED` | Học sinh `ACTIVE` của các lớp | ✓ | ✓ |
| `EXAM_CANCELLED` | Học sinh `ACTIVE` của các lớp và người đã tham gia | ✓ | ✓ |
| `RESULTS_PUBLISHED` | Học sinh có bài đã kết thúc | ✓ | |
| `CLASS_APPROVED` | Học sinh được duyệt | ✓ | |
| `ATTEMPT_FINISHED` | Giáo viên của kỳ thi | ✓ | |
| `CLASS_JOIN_REQUESTED` | Giáo viên của lớp | ✓ | |

- Học sinh của lớp lấy qua `ClassroomApi.findStudents` lúc xử lý event, mỗi người một lần. Ai đã có `EXAM_ASSIGNED` của kỳ thi đó thì không báo lại khi giáo viên thêm lớp khác.
- Học sinh vào lớp sau khi kỳ thi đã giao không nhận `EXAM_ASSIGNED`; thông báo duyệt dẫn tới lớp, nơi có danh sách kỳ thi.
- Email chỉ dành cho việc học sinh cần biết **khi không mở ứng dụng**.

### Thông báo trong ứng dụng

- Bảng `notify_notification`: `recipient_id`, `type` (có `CHECK`), `session_id`, `classroom_id`, `title` (tên kỳ thi hoặc lớp lúc tạo), `start_at`, `end_at`, `created_at`, `read_at`. Câu chữ do giao diện ghép từ `type`.
- **Hai loại của giáo viên được gộp:** mỗi kỳ thi có tối đa một `ATTEMPT_FINISHED` chưa đọc, mỗi lớp tối đa một `CLASS_JOIN_REQUESTED` chưa đọc. Đang có dòng chưa đọc thì không thêm. Unique index một phần (`WHERE read_at IS NULL`) chặn trùng khi hai event xử lý cùng lúc; bên bị chặn coi như xong. Thông báo ghi "Có bài mới kết thúc", không ghi số lượng; bấm vào là tới bảng điểm.
- API cho mọi người đã đăng nhập, chỉ thấy thông báo của mình:

| API | Việc |
|---|---|
| `GET /api/notifications` | Danh sách, mới nhất trước, `PageResponse` |
| `GET /api/notifications/unread-count` | Số trên biểu tượng chuông |
| `POST /api/notifications/{id}/read` | Đánh dấu đã đọc; không phải của mình thì `NOTIFICATION_NOT_FOUND` (404) |
| `POST /api/notifications/read-all` | Đánh dấu đã đọc tất cả |
| `GET /api/notifications/stream` | SSE |
| `GET`, `PUT /api/notifications/preferences` | Bật, tắt nhận email |

### SSE chỉ báo có tin mới

- Stream chỉ gửi `notification_changed`, không kèm nội dung; trình duyệt nhận được thì tải lại số chưa đọc. Nguồn dữ liệu luôn là database.
- Server gửi `notification_changed` ngay khi kết nối, sau đó gửi mỗi khi transaction ghi thông báo đã commit. Nhờ vậy mở lại sau khi rớt mạng không sót tin.
- Kỹ thuật như ADR-0024: đọc bằng `fetch` kèm JWT, ping 25 giây, stream sống tối đa 30 phút, danh sách kết nối theo người dùng giữ trong bộ nhớ. Thêm đường dẫn mới vào cấu hình SSE của nginx.
- Trình duyệt đóng stream khi tab bị ẩn và mở lại khi tab hiện, vì HTTP/1.1 chỉ cho khoảng 6 kết nối tới một địa chỉ, tính chung mọi tab.
- Màn làm bài không mở stream và không hiện thông báo.
- Handler của stream không đọc database. `spring.jpa.open-in-view` đã đặt `false` và phải giữ như vậy: khi còn bật (mặc định), đo ở phòng chờ của ADR-0024 thấy mỗi stream giữ một kết nối database, 10 stream là hết pool và request thường trả lỗi 500. Tắt rồi thì 12 stream không giữ kết nối nào.

### Email

- Bảng `notify_email`: `notification_id`, `status` (`PENDING`, `SENT`, `FAILED`, `SKIPPED`), `attempts`, `next_attempt_at`, `expires_at`, `sent_at`. Ghi cùng transaction với thông báo, nên từ đây ứng dụng khởi động lại không làm mất email.
- Job chạy mỗi 30 giây, gửi lần lượt từng email đến hạn, **không giữ transaction trong lúc gọi SMTP**. Lỗi thì thử lại sau 1, 5 rồi 30 phút; vẫn lỗi thì `FAILED`.
- Quá `expires_at` (giờ đóng kỳ thi) thì `SKIPPED`. Kỳ thi bị hủy thì email `EXAM_ASSIGNED` chưa gửi cũng `SKIPPED`.
- Địa chỉ lấy lúc gửi, qua hàm mới của `IdentityApi` chỉ trả email đã liên kết. Không thêm email vào `UserSummary`, để module khác không nhận thứ nó không cần. Chưa liên kết email hoặc đã tắt nhận email thì `SKIPPED`.
- Tắt nhận email lưu ở `notify_preference` (`user_id`, `email_enabled`); chưa có dòng nào nghĩa là bật.
- `NOTIFICATION_EMAIL_DAILY_LIMIT` (mặc định 200) giới hạn số email thông báo mỗi ngày, để phần hạn mức còn lại cho OTP. Đặt theo gói SMTP đang dùng. Chạm mức thì email chờ sang ngày sau hoặc tới khi hết hạn.
- Job email chạy trên thread riêng (`notify-email-`), tách khỏi thông báo trong ứng dụng và các `@Scheduled` khác: SMTP chậm chỉ làm chậm email, không làm trễ chuông hay job mở và đóng kỳ thi (ADR-0013). Chỉ một thread, vì job gửi lần lượt và chạy song song sẽ gửi trùng.
- Email chưa kèm link, vì backend chưa có cấu hình địa chỉ giao diện.

## Phương án đã cân nhắc

- **Nghiệp vụ gọi thẳng `NotificationApi`:** ghi được cùng transaction, nhưng phần cốt lõi phụ thuộc tính năng phụ, và thông báo lỗi thì nộp bài lỗi theo.
- **Outbox, ghi event vào bảng cùng transaction nghiệp vụ:** gần như không mất event, nhưng mỗi module phát phải có bảng, job đọc và xử lý trùng. Chưa đáng khi mất một thông báo không mất dữ liệu.
- **Spring Modulith:** có sẵn event bền vững, nhưng ADR-0001 đã chọn không dùng.
- **Message broker (RabbitMQ, Kafka):** thêm một dịch vụ phải vận hành cho ứng dụng chạy một instance.
- **Bên nghe chạy đồng bộ sau commit:** dễ test hơn, nhưng làm chậm request và có thể cạn pool (xem trên).
- **Polling số chưa đọc mỗi 30 giây, không SSE:** đơn giản hơn, nhưng thông báo tới trễ, và mọi người đang mở ứng dụng đều hỏi lặp lại. Phần đọc SSE ở frontend đã có sẵn.
- **Gửi nội dung thông báo qua SSE:** bớt một request, nhưng có hai nguồn dữ liệu và phải xử lý tin bị sót.
- **Mỗi bài nộp một thông báo, gộp khi đọc:** hiện được "5 bài mới", nhưng phân trang phải trộn dòng gộp với dòng thường.
- **Email cho mọi loại thông báo:** dễ hết hạn mức SMTP, khi đó không ai nhận được mã OTP.

## Hệ quả

- (+) Nghiệp vụ không biết thông báo tồn tại; thêm loại thông báo hay kênh mới chỉ sửa `notification`, trừ khi cần event mới.
- (+) Email được thử lại và không mất khi ứng dụng khởi động lại.
- (+) Có đường event dùng lại được cho việc khác, ví dụ thống kê.
- (−) Có thể mất thông báo trong khoảng ngắn sau commit (xem trên).
- (−) Email có thể gửi trùng, nếu ứng dụng chết sau khi SMTP nhận mà chưa kịp ghi `SENT`.
- (−) Luồng xử lý khó lần theo hơn gọi hàm trực tiếp, và phần bất đồng bộ khó test hơn.
- (−) Thêm một module, ba bảng, một job và một stream cho mỗi tab đang mở.
- (−) SSE chỉ đúng khi chạy một instance. Nhiều instance thì job gửi email cũng phải tránh lấy trùng.
- Chưa làm: nhắc sắp tới giờ thi hoặc sắp hết hạn, thông báo từ `proctoring`, bật tắt theo từng loại, link trong email, tự xóa thông báo cũ.
- Xem lại khi: có event không được phép mất (chuyển sang outbox), chạy nhiều instance, hoặc bảng thông báo lớn.
