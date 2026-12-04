# ADR-0026: Cho làm bài nhiều lần trong một kỳ thi, điểm tính là lần cao nhất

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-04
- **Liên quan:** [ADR-0010](0010-tham-gia-bang-ma-ky-thi.md) (thay ý "mỗi học sinh một lượt làm bài"), [ADR-0013](0013-xu-ly-het-gio-lam-bai.md) (hạn chót từng lần)

## Bối cảnh

MVP cho mỗi học sinh một lượt làm bài trong mỗi kỳ thi (`UNIQUE (session_id, student_id)` ở `exam_attempt`). Giáo viên muốn dùng kỳ thi để **luyện tập**: học sinh làm lại nhiều lần và thấy mình tiến bộ. Ứng dụng đã chạy production, nên kỳ thi và bài làm cũ phải giữ nguyên cách hoạt động.

## Quyết định

- **Số lần làm bài là cài đặt của kỳ thi** (`exam_session.max_attempts`): 1–100, hoặc `0` là không giới hạn. Mặc định 1, nên kỳ thi cũ và kỳ thi tạo không chọn gì vẫn như trước. Giáo viên đổi được bất cứ lúc nào (`PUT /api/exam/sessions/{id}/max-attempts`); giảm số lần không xóa các lần đã làm, chỉ chặn lần mới.
- **Mỗi lần là một `Attempt`** có `attempt_number` (từ 1) và cờ `latest` (lần mới nhất). Đồng hồ, lưu đáp án, nộp, hết giờ, khóa và cộng giờ áp dụng cho từng lần như cũ.
- **Chỉ làm lần mới khi:** kỳ thi đang mở (chưa tới giờ đóng), lần trước đã kết thúc (`ATTEMPT_ALREADY_STARTED` nếu còn bài đang làm) và còn lượt (`ATTEMPT_LIMIT_REACHED`). Kỳ thi đóng thì không làm thêm được.
- **Database chặn hai lần bắt đầu cùng lúc:** `UNIQUE (session_id, student_id, attempt_number)` và unique index một phần `(session_id, student_id) WHERE latest`. Bài đang làm luôn là lần mới nhất (`CHECK (latest OR status <> 'IN_PROGRESS')`). Lúc bắt đầu lần mới, lần cũ được bỏ cờ `latest` và flush trước khi thêm lần mới, vì Hibernate chạy INSERT trước UPDATE.
- **Mỗi học sinh một điểm đại diện là lần cao nhất** trong các lần đã kết thúc; cùng điểm thì lấy lần sớm hơn. Bảng điểm, thống kê (trung bình, cao nhất, thấp nhất) và "Kỳ thi của tôi" dùng điểm này. **Trạng thái** (chưa làm, đang làm, đã xong) lấy từ lần mới nhất, nên giám sát, bộ lọc và hai tab "Sắp tới" / "Lịch sử điểm" theo lần mới nhất.
- **Lịch sử từng lần:** giáo viên xem `GET /api/exam/sessions/{id}/attempts?studentId=`, mở ra từ dòng của học sinh trong bảng điểm; học sinh xem `GET /api/exam/my-sessions/{id}/attempts`. Điểm từng lần với học sinh vẫn theo cài đặt xem kết quả của kỳ thi.
- Học sinh làm lại **qua phòng chờ**, như lần đầu, để đọc lại luật và vào toàn màn hình nếu có giám sát.

## Phương án đã cân nhắc

- **Điểm là lần cuối hoặc trung bình các lần:** lần cuối phạt học sinh làm thử thêm; trung bình phạt các lần đầu khi đang học. Luyện tập nên khuyến khích làm lại, nên lấy lần cao nhất. Có thể thêm lựa chọn cách tính sau.
- **Mỗi lần một dòng trong bảng điểm:** thống kê và xếp hạng bị lệch theo số lần làm; bảng dài và khó đọc. Một dòng mỗi học sinh, mở ra để xem từng lần.
- **Không có cờ `latest`, tìm lần mới nhất bằng `max(attempt_number)`:** mọi truy vấn lọc theo trạng thái (bảng điểm, hai tab, giám sát) phải thêm subquery; cờ cũng cho phép unique index chặn hai lần bắt đầu cùng lúc.
- **Cho làm lại cả sau khi kỳ thi đóng:** kỳ thi đóng là lúc công bố đáp án, làm lại sau đó thì điểm không còn ý nghĩa; muốn luyện tiếp thì tạo kỳ thi mới.

## Hệ quả

- (+) Kỳ thi cũ không đổi hành vi; luyện tập chỉ là đổi một cài đặt.
- (+) Giáo viên và học sinh đều thấy được tiến bộ qua từng lần.
- (−) Thêm một cột và hai ràng buộc ở `exam_attempt`; mọi truy vấn "bài của học sinh trong kỳ thi" phải nhớ lọc `latest`.
- (−) Làm nhiều lần thì có thể nhớ đáp án nếu kỳ thi cho xem đáp án; đáp án chỉ hiện sau khi kỳ thi đóng nên trong lúc còn làm lại được thì chưa lộ.
- Xem lại khi: giáo viên cần chọn cách tính điểm khác, hoặc cần xáo câu, xáo lựa chọn giữa các lần.
