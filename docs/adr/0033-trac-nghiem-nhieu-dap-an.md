# ADR-0033: Câu trắc nghiệm nhiều đáp án đúng, chấm đúng hết mới có điểm

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-15
- **Liên quan:** [ADR-0016](0016-moi-cau-mot-diem-quy-ve-thang-10.md) (mỗi câu 1 điểm), [ADR-0025](0025-cau-hoi-tra-loi-ngan.md) (loại câu), [ADR-0027](0027-sua-dap-an-va-huy-cau-trong-ky-thi.md) (sửa đáp án trong kỳ thi)

## Bối cảnh

Hệ thống có hai loại câu: trắc nghiệm một đáp án (`SINGLE_CHOICE`) và trả lời ngắn (`SHORT_ANSWER`). Giáo viên cần thêm câu trắc nghiệm **nhiều đáp án đúng**: học sinh phải chọn mọi lựa chọn đúng trong 2–6 lựa chọn.

Ràng buộc:
- Ứng dụng đã chạy production: dữ liệu và API của hai loại câu đang có phải giữ nguyên.
- Mỗi câu vẫn 1 điểm (ADR-0016); điểm bài tính bằng đếm số câu đúng.
- Đảo đáp án theo bài làm (`AttemptOrder`) và sửa đáp án trong kỳ thi đã mở (ADR-0027) phải dùng được với loại câu mới.

## Quyết định

- **Loại câu mới `MULTIPLE_CHOICE`**, thêm vào `CHECK` của cột `type` ở `design_question` và `exam_session_question`. Không gộp vào `SINGLE_CHOICE`: câu một đáp án giữ nguyên dữ liệu, API và cách hiển thị (radio).
- **Đáp án đúng** lưu ở cột mới `correct_options_json`: mảng vị trí lựa chọn, bắt đầu từ 0, không trùng, đã sắp xếp, ví dụ `[0,2]`. Có từ 1 đến hết số lựa chọn. Cho phép chỉ một vị trí đúng để học sinh không suy ra được số đáp án từ loại câu. `CHECK` giữ cho mỗi loại chỉ có cột đáp án của loại đó. Bản chụp đề có thêm `original_correct_options_json` như các cột `original_*` của ADR-0027.
- **Bài làm**: `exam_answer.selected_options_json` (mảng vị trí gốc, đã sắp xếp). Mỗi dòng có đúng một trong `selected_option`, `text_answer`, `selected_options_json`. Vẫn dùng `PUT /api/exam/attempts/{id}/answers/{questionId}`, body gửi `selectedOptions`; sai loại báo `ANSWER_TYPE_MISMATCH`. Gửi mảng rỗng là xóa đáp án (câu thành bỏ trống), như text rỗng của câu trả lời ngắn.
- **Chấm: đúng hết mới có điểm.** Câu đúng khi tập lựa chọn của học sinh **bằng đúng** tập đáp án đúng: thiếu hay thừa một lựa chọn đều là sai. Mỗi câu vẫn 1 điểm, ADR-0016 giữ nguyên.
- **Đảo đáp án**: câu nhiều đáp án cũng được đảo lựa chọn; mỗi vị trí được đổi giữa vị trí hiển thị và vị trí gốc bằng cùng phép đảo của câu một đáp án.
- **Sửa đáp án trong kỳ thi** (ADR-0027): `PUT .../answer-key` nhận `correctOptions` cho câu nhiều đáp án, rồi chấm lại như hai loại kia.
- **Nhập bằng dán text**: khối có dòng lựa chọn `A.`, `B.` và dòng `Đáp án:` nhiều chữ cái (`Đáp án: A, C` hoặc `Đáp án: AC`) là câu nhiều đáp án; một chữ cái vẫn là câu một đáp án.

## Phương án đã cân nhắc

- **Chấm điểm từng phần** (đúng 3/4 ý được 0,75, hoặc thang 0,1/0,25/0,5/1 của đề THPT): công bằng hơn với học sinh làm đúng một phần, nhưng phải bỏ "mỗi câu đúng hoặc sai" của ADR-0016, đổi điểm từ đếm câu đúng sang cộng điểm từng câu, và đổi kết quả, thống kê, chấm lại. Để sau nếu giáo viên cần.
- **Gộp vào `SINGLE_CHOICE`, đổi `correct_option` thành mảng cho mọi câu trắc nghiệm**: ít loại câu hơn, nhưng phải chuyển dữ liệu production và đổi API của câu đang có; giao diện cũng không còn biết nên hiện radio hay checkbox.
- **Bảng riêng cho đáp án đúng / lựa chọn đã chọn**: chuẩn hơn về quan hệ, nhưng dữ liệu luôn đọc và ghi cùng câu hỏi hoặc dòng đáp án; mảng JSON như `options_json` và `accepted_answers_json` là đủ (ADR-0025).

## Hệ quả

- (+) Dữ liệu, API và giao diện của hai loại câu đang có không đổi.
- (+) Công thức điểm, thống kê và chấm lại không đổi: vẫn chỉ đếm số câu đúng.
- (−) Học sinh chọn đúng phần lớn vẫn được 0 điểm cho câu đó; giáo viên cần biết điều này khi ra đề.
- (−) Thêm một loại câu nên các màn soạn câu, làm bài, xem kết quả, sửa đáp án đều có thêm một nhánh.
