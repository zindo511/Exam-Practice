# ADR-0027: Sửa đáp án và hủy câu trong kỳ thi đã mở, chấm lại từ đáp án đã lưu

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-04 (cập nhật 2026-12-04: lưu đáp án lúc mở để câu hủy rồi bỏ hủy, hoặc sửa rồi trả về đáp án cũ, không còn bị báo là đã điều chỉnh)
- **Liên quan:** [ADR-0003](0003-snapshot-de-khi-mo-ky-thi.md) (làm phần "sau MVP" ghi ở Hệ quả), [ADR-0016](0016-moi-cau-mot-diem-quy-ve-thang-10.md) (cách tính điểm), [ADR-0017](0017-thu-lai-khi-xung-dot-optimistic-locking.md) (xung đột khi ghi bài làm), [ADR-0026](0026-cho-lam-bai-nhieu-lan.md) (nhiều lần làm bài)

## Bối cảnh

Khi kỳ thi mở, đề được chép thành bản đề của kỳ thi (`exam_session_question`) và từ đó kỳ thi chỉ dùng bản này (ADR-0003). Sửa câu trong ngân hàng không ảnh hưởng tới kỳ thi đã mở. Đây là chủ ý: người làm trước và người làm sau phải được chấm theo cùng một đề.

Nhưng giáo viên có lúc phát hiện câu sai **sau khi** kỳ thi đã mở, khi học sinh đang làm hoặc đã nộp:
- Đánh nhầm đáp án đúng, hoặc câu trả lời ngắn thiếu một cách viết đáng được chấp nhận.
- Câu sai đề, mơ hồ, không có đáp án đúng hoặc có hai lựa chọn cùng đúng.

Hiện chưa có cách sửa, giáo viên chỉ còn cách hủy cả kỳ thi. ADR-0003 đã ghi việc này là phần sau MVP: thao tác riêng trong `examination`, không phải sửa đề gốc.

Những gì đã có giúp việc này đơn giản:
- Lựa chọn của học sinh lưu từng câu (`exam_answer`), nên **chấm lại được bất cứ lúc nào**.
- Bài chỉ được chấm **lúc kết thúc** (nộp, hết giờ, bị khóa): `ExamSession.grading()` đọc đáp án từ bản đề của kỳ thi ngay lúc đó. Trong lúc làm, server không chấm và trình duyệt không nhận đáp án.
- Bản đề của kỳ thi giữ `source_question_id`, nên tìm lại được câu gốc trong ngân hàng.

## Quyết định

### Hai thao tác trên bản đề của kỳ thi

Chỉ giáo viên của kỳ thi làm được, khi kỳ thi ở `OPEN` hoặc `CLOSED`. Kỳ thi `SCHEDULED` chưa có bản đề riêng, nên sửa thẳng câu trong ngân hàng là đủ; kỳ thi `CANCELLED` không có bài để chấm. Trạng thái khác trả lỗi trạng thái không hợp lệ như các thao tác khác của kỳ thi.

1. **Sửa đáp án:** `PUT /api/exam/sessions/{sessionId}/questions/{sessionQuestionId}/answer-key`
   - Câu trắc nghiệm gửi `correctOption` (trong phạm vi các lựa chọn); câu trả lời ngắn gửi `acceptedAnswers` (cùng giới hạn như khi soạn câu, ADR-0025).
   - Chỉ sửa đáp án. **Không sửa nội dung, lựa chọn, hình hay loại câu**: học sinh có thể đã trả lời theo nội dung cũ. Câu sai nội dung thì dùng thao tác 2.
2. **Hủy câu / bỏ hủy:** `PUT /api/exam/sessions/{sessionId}/questions/{sessionQuestionId}/voided`, body `{ "voided": true | false }`
   - Câu đã hủy được **tính đúng cho mọi bài**, kể cả bài bỏ trống câu đó. Tổng số câu, và vì vậy công thức điểm của ADR-0016, giữ nguyên.
   - Bỏ hủy được, để sửa khi bấm nhầm; bỏ hủy thì câu lại chấm theo đáp án hiện tại.

Hai lựa chọn cùng đúng ở câu trắc nghiệm thì dùng hủy câu, không đổi `correct_option` thành danh sách.

### Chấm lại

- Mỗi thao tác chạy trong **một transaction**: đổi bản đề của kỳ thi, rồi chấm lại **mọi bài đã kết thúc** (`SUBMITTED`, `EXPIRED`, `LOCKED`, mọi lần làm bài) từ đáp án đã lưu, ghi lại `correct_count` và `score`. Trạng thái, `submitted_at` và các thông tin khác của bài giữ nguyên.
- **Bài đang làm không cần xử lý gì:** lúc kết thúc, bài tự được chấm theo đáp án mới vì `grading()` đọc bản đề lúc đó. Học sinh đang làm không thấy gì thay đổi; không đẩy gì xuống trình duyệt.
- Gửi lại đúng giá trị cũ vẫn chấm lại. Điểm đại diện khi làm nhiều lần (lần cao nhất, ADR-0026) và thống kê của kỳ thi tính từ điểm từng bài, nên tự đúng sau khi chấm lại.
- Xung đột optimistic locking với bài đang được ghi cùng lúc thì thử lại như ADR-0017.
- Trả về câu vừa sửa và số bài đã chấm lại, để giao diện báo "Đã chấm lại N bài".

### Dữ liệu

Migration `examination` cho `exam_session_question`:
- `correct_option`, `accepted_answers_json`: entity bỏ `updatable = false`; các `CHECK` theo loại câu giữ nguyên.
- Thêm `voided BOOLEAN NOT NULL DEFAULT FALSE`.
- Thêm `adjusted_at TIMESTAMPTZ` (rỗng nếu chưa điều chỉnh): lần cuối sửa đáp án, hủy hoặc bỏ hủy.
- Thêm `original_correct_option`, `original_accepted_answers_json`: đáp án lúc mở kỳ thi, ghi một lần và không đổi. Câu **đang được điều chỉnh** khi đã hủy hoặc đáp án khác đáp án lúc mở; hủy rồi bỏ hủy, hay sửa rồi trả về đáp án cũ, thì câu không còn tính là điều chỉnh. Các câu đã có trước migration lấy đáp án hiện tại làm đáp án lúc mở.

`SessionQuestion` có hàm hành vi `changeAnswerKey(...)` và `changeVoided(...)`, kiểm tra loại câu và phạm vi lựa chọn. `Grading.AnswerKey` thêm cờ `voided`: câu đã hủy thì mọi bài đều đúng câu đó, kể cả khi không có dòng `exam_answer`, nên chấm theo **danh sách câu của kỳ thi** chứ không chỉ theo các câu học sinh đã trả lời.

Không lưu lịch sử từng lần sửa, chỉ lưu đáp án lúc mở để so sánh: chỉ giáo viên của kỳ thi sửa được. Ghi log ứng dụng khi điều chỉnh (kỳ thi, câu, đáp án cũ và mới).

### Sửa luôn câu gốc trong ngân hàng

Bản đề của kỳ thi và câu trong ngân hàng là hai việc riêng: sửa kỳ thi chỉ để chấm đúng kỳ thi đó; câu gốc vẫn sai thì các đề và kỳ thi sau vẫn dính lỗi.

- Hộp thoại "Sửa đáp án" có ô tích **"Sửa luôn câu gốc trong ngân hàng"**, tích sẵn. Giao diện gọi API của kỳ thi trước, xong mới gọi `PUT /api/design/questions/{sourceQuestionId}` với câu gốc vừa tải lại, chỉ đổi đáp án.
- **Backend không tự sửa ngân hàng:** `examination` không ghi vào `examdesign` (ADR-0003, chiều phụ thuộc ở ADR-0004).
- Chỉ hiện ô tích khi câu gốc còn trong ngân hàng và **nội dung, lựa chọn vẫn giống bản đề của kỳ thi**. Câu gốc đã sửa hoặc đã xóa thì thay bằng dòng nhắc "Câu gốc đã thay đổi, hãy kiểm tra trong ngân hàng", để không gán đáp án vào lựa chọn đã đổi chỗ.
- Hủy câu không có ô tích này: câu sai đề cần giáo viên tự viết lại ở ngân hàng.
- Kỳ thi khác đã mở với cùng câu thì mỗi kỳ thi có bản đề riêng, giáo viên sửa từng kỳ thi.

### Học sinh thấy gì

- Điểm mới hiện theo cài đặt xem kết quả của kỳ thi như mọi điểm khác.
- Trang kết quả ghi "Điểm đã được chấm lại do điều chỉnh câu X" khi kỳ thi có câu đang được điều chỉnh (đã hủy hoặc đáp án khác lúc mở). Khi kỳ thi cho xem đáp án, câu đã hủy ghi "Câu đã hủy, tính đúng cho mọi bài".
- Câu đã hủy vẫn hiện trong lúc làm bài; trả lời hay không đều không ảnh hưởng.

## Phương án đã cân nhắc

- **Sửa câu trong ngân hàng rồi đẩy sang kỳ thi:** phá vỡ snapshot và chiều phụ thuộc (ADR-0003, ADR-0004), và sửa nhầm một câu dùng ở nhiều kỳ thi là đổi điểm của tất cả.
- **Hủy câu bằng cách bỏ câu khỏi mẫu số** (đúng x / (n − 1)): công bằng hơn về thống kê, nhưng phải đổi công thức ở `Grading`, và bài làm đúng câu đó bị giảm điểm nên học sinh dễ thắc mắc. Tính đúng cho mọi bài giống cách xử lý câu sai đề quen thuộc ở các kỳ thi ở Việt Nam và không ai bị trừ điểm.
- **Cho sửa cả nội dung câu khi đang thi:** học sinh đã trả lời theo nội dung cũ bị thiệt, còn người làm sau thấy đề khác. Câu sai nội dung thì hủy.
- **Nhiều đáp án đúng cho câu trắc nghiệm** (`correct_option` thành danh sách): phải đổi cột, chấm điểm và giao diện cho một trường hợp hiếm; hủy câu xử lý được.
- **Đợi kỳ thi đóng mới cho sửa:** không cần, vì bài đang làm chỉ được chấm lúc kết thúc; sửa sớm thì học sinh nộp sau có điểm đúng ngay.
- **Bảng lịch sử điều chỉnh** (đáp án cũ, mới, thời điểm cho từng lần): truy vết đầy đủ hơn, nhưng chưa có ai cần xem ngoài giáo viên của kỳ thi. Thêm khi cần, ví dụ khi có nhiều giáo viên cùng quản lý một kỳ thi.

## Hệ quả

- (+) Phát hiện câu sai lúc nào cũng sửa được, không phải hủy kỳ thi; học sinh đang làm không bị gián đoạn.
- (+) Không đổi công thức điểm, không phải gửi gì xuống trình duyệt học sinh.
- (+) Giữ nguyên ranh giới module: kỳ thi tự sửa bản đề của mình, ngân hàng do giao diện sửa riêng.
- (−) Bản đề của kỳ thi không còn bất biến hoàn toàn: đáp án và cờ hủy đổi được sau khi mở.
- (−) Điểm học sinh đã xem có thể đổi; phải báo rõ trên trang kết quả.
- (−) Khe rất hẹp: bài kết thúc đúng lúc transaction chấm lại đang chạy có thể đã đọc đáp án cũ và không có trong danh sách chấm lại. Rất hiếm; giáo viên lưu lại đáp án một lần nữa là chấm lại hết. Chưa làm cơ chế khóa cho trường hợp này.
- Nên làm sau: cột **tỉ lệ đúng từng câu** trong kỳ thi, vì câu có tỉ lệ đúng thấp bất thường thường là câu đánh nhầm đáp án.
- Xem lại khi: cần cho câu trắc nghiệm nhiều đáp án đúng, cần lịch sử điều chỉnh, hoặc cần điểm từng câu khác nhau (ADR-0016).
