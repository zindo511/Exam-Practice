# ADR-0025: Câu hỏi trả lời ngắn, chấm tự động bằng so khớp đã chuẩn hóa

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-04
- **Liên quan:** [ADR-0003](0003-snapshot-de-khi-mo-ky-thi.md) (bản chụp đề), [ADR-0016](0016-moi-cau-mot-diem-quy-ve-thang-10.md) (mỗi câu 1 điểm)

## Bối cảnh

Hệ thống chỉ có câu trắc nghiệm một đáp án đúng: `design_question`, `exam_session_question` và `exam_answer` đều giả định câu có lựa chọn và đáp án là vị trí của một lựa chọn. Giáo viên cần thêm loại câu **trả lời ngắn**: học sinh gõ một đáp án ngắn (một từ, một cụm từ, một con số) thay vì chọn.

Ràng buộc:
- Ứng dụng đã chạy production, migration phải giữ nguyên dữ liệu đang có.
- Chấm tự động ngay khi nộp, như câu trắc nghiệm; giáo viên không có màn chấm tay.
- Cùng một đáp án có thể được gõ nhiều cách: hoa thường, khoảng trắng thừa, `0,5` hay `0.5`, chữ có dấu gõ bằng bộ gõ khác nhau (dựng sẵn hay tổ hợp Unicode).

## Quyết định

- **Loại câu là một cột** `type` (`SINGLE_CHOICE`, `SHORT_ANSWER`) ở `design_question` và `exam_session_question`, mặc định `SINGLE_CHOICE` cho dữ liệu cũ.
- **Đáp án chấp nhận được** lưu dạng mảng JSON trong cột `accepted_answers_json` (như `options_json`), từ 1 đến 10 đáp án, mỗi đáp án tối đa 200 ký tự. Câu trả lời ngắn có `options_json = []` và `correct_option` rỗng; `CHECK` giữ cho mỗi loại chỉ có dữ liệu của loại đó.
- **Bài làm**: `exam_answer.text_answer` (tối đa 200 ký tự) cạnh `selected_option`; mỗi dòng có đúng một trong hai. Vẫn dùng `PUT /api/exam/attempts/{id}/answers/{questionId}`, body gửi `selectedOption` hoặc `textAnswer` theo loại câu; sai loại báo `ANSWER_TYPE_MISMATCH`. Gửi text rỗng là xóa đáp án (câu thành bỏ trống).
- **Chấm**: đúng khi đáp án của học sinh khớp **một** đáp án chấp nhận được sau khi cả hai được chuẩn hóa (`ShortAnswer` trong `shared`):
  1. Chuẩn hóa Unicode NFC.
  2. Bỏ khoảng trắng hai đầu, gộp khoảng trắng liên tiếp thành một.
  3. Bỏ dấu `.`, `,`, `;`, `!`, `?` ở cuối.
  4. Không phân biệt hoa thường.
  5. Nếu **cả hai** đều là số (dấu thập phân là `.` hoặc `,`, ví dụ `-0,5`, `.5`, `12.50`) thì so theo giá trị: `0,5` = `0.5` = `.50`. Không phải số thì so chuỗi.

  **Không bỏ dấu tiếng Việt**: "ma", "mã", "má" khác nghĩa. Muốn chấp nhận bản không dấu thì giáo viên thêm nó vào danh sách đáp án. Không tính biểu thức (`1/2` ≠ `0.5`) và không hiểu dấu phân cách hàng nghìn (`1.000` là một, không phải một nghìn); đáp án số nên viết không có dấu phân cách.
- **Mỗi câu vẫn 1 điểm**, đúng hoặc sai ([ADR-0016](0016-moi-cau-mot-diem-quy-ve-thang-10.md) giữ nguyên).
- **Chưa có chấm tay hay sửa điểm.** Đáp án chấp nhận được chụp vào kỳ thi lúc mở như mọi nội dung câu khác ([ADR-0003](0003-snapshot-de-khi-mo-ky-thi.md)).
- **Nhập bằng dán text**: khối không có dòng lựa chọn `A.`, `B.` mà có `Đáp án: …` là câu trả lời ngắn; nhiều đáp án cách nhau bằng `|` (dấu phẩy và chấm phẩy có thể nằm trong đáp án số).

## Phương án đã cân nhắc

- **Bảng riêng cho đáp án chấp nhận được:** chuẩn hơn về quan hệ, nhưng đáp án luôn được đọc và ghi cùng câu hỏi, không bao giờ truy vấn riêng; JSON như `options_json` là đủ và không thêm thực thể con.
- **Dùng lại `options_json` để chứa đáp án chấp nhận được:** không cần cột mới, nhưng cùng một cột mang hai nghĩa, và bản chụp đề có thể vô tình gửi đáp án xuống trình duyệt học sinh như lựa chọn.
- **Bỏ dấu tiếng Việt khi so:** dễ dãi với học sinh gõ không dấu nhưng chấm đúng cả đáp án sai nghĩa; để giáo viên chủ động liệt kê.
- **So khớp bằng biểu thức chính quy hoặc tính giá trị biểu thức:** linh hoạt nhưng giáo viên khó viết đúng và khó kiểm tra; ngoài phạm vi MVP.
- **Cho giáo viên chấm tay từng câu:** cần lưu kết quả từng câu, ghi ai sửa, tính lại điểm sau khi kỳ thi đóng; là một tính năng riêng.

## Hệ quả

- (+) Thêm loại câu mà không đổi API đang có của câu trắc nghiệm; dữ liệu cũ hợp lệ nguyên vẹn.
- (+) Một hàm chuẩn hóa duy nhất cho cả kiểm tra đáp án trùng khi soạn và chấm bài.
- (−) Học sinh gõ đáp án đúng nhưng khác cách viết mà giáo viên không lường trước sẽ bị chấm sai, và giáo viên chưa sửa được.
- (−) Đổi quy tắc chuẩn hóa sau này làm điểm tính lại khác điểm đã lưu; điểm đã chấm không tự đổi.
- Xem lại khi giáo viên cần sửa điểm: hướng gọn nhất là "chấp nhận thêm đáp án cho câu trong kỳ thi đã đóng rồi chấm lại mọi bài", không cần lưu điểm sửa tay cho từng bài.
