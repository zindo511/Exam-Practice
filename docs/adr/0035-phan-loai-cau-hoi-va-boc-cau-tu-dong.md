# ADR-0035: Phân loại câu hỏi theo môn, chuyên đề, mức độ và bốc câu tự động khi soạn đề

- **Trạng thái:** Đề xuất
- **Ngày:** 2026-12-20
- **Liên quan:** [ADR-0003](0003-snapshot-de-khi-mo-ky-thi.md) (kỳ thi chụp đề lúc mở), [ADR-0007](0007-flat-id-linking.md) (liên kết bằng ID), [ADR-0028](0028-thu-muc-de-thi.md) (thư mục đề thi), [ADR-0034](0034-cau-dung-sai-va-trong-so-cau.md) (trọng số, phần suy ra từ loại câu)

## Bối cảnh

Dữ liệu đã chia đúng 3 tầng:

| Tầng | Bảng | Cách giữ câu hỏi |
|---|---|---|
| Ngân hàng câu hỏi | `design_question` | Câu gốc, sống độc lập với đề |
| Đề thi (mẫu đề) | `design_exam` + `design_exam_question` | Chỉ tham chiếu `question_id`, kèm thứ tự và trọng số |
| Kỳ thi | `exam_session` + `exam_session_question` | Bản chụp lúc mở, không phụ thuộc đề và ngân hàng nữa |

Nhưng **ngân hàng câu hỏi còn phẳng**: mỗi câu chỉ có nội dung, loại câu và đáp án. Danh sách câu chỉ lọc được theo từ khóa, loại câu và "chưa dùng trong đề nào". Khi ngân hàng lên hàng trăm, hàng nghìn câu:

- **Khó tìm câu để dùng lại**, nên giáo viên soạn lại câu đã có, ngân hàng thêm câu trùng.
- **Không ra được đề theo ma trận** (ví dụ 5 câu chuyên đề A mức Biết, 3 câu chuyên đề B mức Vận dụng): giáo viên phải tự lọc và chọn từng câu.
- **Không thống kê được điểm yếu theo chuyên đề**: kỳ thi chỉ biết câu, không biết câu thuộc chuyên đề nào.

Ràng buộc:
- Ứng dụng đã chạy production, câu hỏi cũ chưa có phân loại.
- Giữ cách làm đơn giản (truy vấn JPQL thường, không SQL native) và không đổi kiến trúc 3 tầng.
- `examination` không được đọc bảng `design_` (ADR-0007): dữ liệu nào kỳ thi cần thì phải nằm trong bản chụp.

## Quyết định

### 1. Môn và chuyên đề: cây cố định 2 tầng của từng giáo viên

- Bảng mới trong `examdesign`:
  - `design_subject`: `id`, `teacher_id`, `name`, `created_at`, `updated_at`. Ví dụ: Toán 7, Vật lý 12.
  - `design_topic`: `id`, `subject_id` (foreign key tới `design_subject`, cùng module nên được phép), `name`, `created_at`, `updated_at`. Ví dụ: Số hữu tỉ, Dao động cơ.
- **Đúng 2 tầng**, không lồng thêm. Cây sâu hơn (chương › bài › dạng) làm khó cả lọc lẫn bốc câu. Cần chia nhỏ hơn thì đặt tên chuyên đề chi tiết hơn.
- **Mỗi giáo viên một cây riêng**, như thư mục đề (ADR-0028). Ngân hàng câu hỏi vốn đã theo `teacher_id`, và chưa có khái niệm tổ bộ môn hay chia sẻ.
- Tên 1–100 ký tự, cắt khoảng trắng hai đầu; **không trùng tên** giữa các môn của một giáo viên, giữa các chuyên đề của một môn (so không phân biệt hoa thường), kiểm tra ở service.
- **Chỉ xóa được khi rỗng**: môn còn chuyên đề, chuyên đề còn câu hỏi chưa lưu trữ thì không xóa được. Câu đã lưu trữ trong chuyên đề bị xóa thì bỏ `topic_id`, giống đề đã lưu trữ khi xóa thư mục (ADR-0028).
- Entity chỉ giữ `subjectId`, không dùng `@ManyToOne`.

### 2. Câu hỏi có chuyên đề và mức độ nhận thức

- `design_question` thêm hai cột, **đều cho phép rỗng**:
  - `topic_id`: foreign key tới `design_topic`. Câu chỉ lưu chuyên đề; môn suy ra từ chuyên đề, không lưu trùng.
  - `difficulty`: `VARCHAR(20)`, `CHECK (difficulty IN ('KNOW', 'UNDERSTAND', 'APPLY'))`, lưu `@Enumerated(EnumType.STRING)`.
- **Mức độ theo 3 mức Biết, Hiểu, Vận dụng** của chương trình GDPT 2018. Ma trận đề kiểm tra và đề tốt nghiệp THPT từ năm 2025 dùng đúng 3 mức này, nên giáo viên lập ma trận không phải quy đổi.
- **Rỗng nghĩa là chưa phân loại.** Câu cũ giữ rỗng, không gán mặc định: gán sẵn "Hiểu" cho mọi câu cũ là dữ liệu sai, và bốc câu theo ma trận sẽ bốc nhầm. Giao diện soạn câu mới **bắt buộc chọn** chuyên đề và mức độ; API vẫn nhận rỗng để nhập nhanh rồi phân loại sau.
- Không thêm trạng thái DRAFT/PUBLISHED: `archived_at` đã là xóa mềm, và chưa có khâu duyệt câu hỏi.

### 3. Lọc và phân loại hàng loạt trong ngân hàng

- `GET /api/design/questions` thêm tham số `subjectId`, `topicId`, `difficulty` và `unclassified=true` (câu thiếu chuyên đề hoặc mức độ). Kết hợp được với `keyword`, `type`, `unused` đang có. Truy vấn vẫn là JPQL trong `QuestionRepository.search`.
- `PUT /api/design/questions/classification`: body `{ "questionIds": [...], "topicId": ..., "difficulty": ... }`, gán cùng chuyên đề và/hoặc mức độ cho nhiều câu (tối đa 100). Trường bỏ trống thì giữ nguyên giá trị cũ. Đây là cách giáo viên phân loại nhanh ngân hàng câu cũ.
- `POST`/`PUT /api/design/questions` nhận thêm `topicId` và `difficulty`. Nhập bằng dán text (`POST /api/design/questions/batch`) gửi hai trường này trong từng câu: giao diện cho chọn chuyên đề và mức độ chung cho cả lô; từng câu có thể ghi riêng dòng `Mức độ: Biết` (hoặc `Hiểu`, `Vận dụng`, viết tắt `NB`, `TH`, `VD`) sau dòng đáp án, ghi riêng được ưu tiên hơn mức độ chung.
- API cây: `GET /api/design/subjects` trả mọi môn kèm danh sách chuyên đề và số câu của từng chuyên đề, danh sách phẳng, không phân trang (mỗi giáo viên chỉ vài chục chuyên đề). Môn: `POST /api/design/subjects`, `PUT`/`DELETE /api/design/subjects/{id}`. Chuyên đề: `POST /api/design/subjects/{id}/topics`, `PUT`/`DELETE /api/design/topics/{id}`. Chuyên đề không chuyển sang môn khác.
- **Giao diện:** trang Ngân hàng câu hỏi có cây môn › chuyên đề bên trái, thêm mục **"Chưa phân loại"**; bộ lọc mức độ bên trên danh sách; chọn nhiều câu rồi bấm "Phân loại".

### 4. Bốc câu tự động theo ma trận vào đề tĩnh

Bốc câu là **công cụ soạn đề**, không phải loại đề mới: kết quả là danh sách câu bình thường trong `design_exam_question`.

- `POST /api/design/exams/{id}/auto-pick`, body:

  ```json
  {
      "rules": [
          { "topicId": 12, "difficulty": "KNOW", "type": "SINGLE_CHOICE", "count": 5 },
          { "topicId": 15, "difficulty": "APPLY", "count": 3 }
      ],
      "excludeQuestionIds": [101, 102]
  }
  ```

  - `topicId` và `count` (1–100) bắt buộc; `difficulty` và `type` bỏ trống là không lọc theo tiêu chí đó. Tối đa 20 quy tắc; tổng số câu bốc cộng số câu trong `excludeQuestionIds` không quá 100, bằng số câu tối đa của một đề.
  - `excludeQuestionIds` là các câu đang có trong đề trên màn soạn (có thể chưa lưu), để không bốc trùng.
- **Chỉ trả về câu đã bốc, không ghi vào đề.** Giao diện thêm các câu này vào cuối danh sách đang soạn; giáo viên xem, đổi tay vài câu không ưng, đặt trọng số, rồi lưu bằng `PUT /api/design/exams/{id}/questions` như hiện nay. Không có đường ghi đề thứ hai, kiểm tra của đề (tối đa 100 câu, không trùng câu) giữ nguyên một chỗ.
- **Câu được bốc:** của chính giáo viên, chưa lưu trữ, khớp đúng chuyên đề, mức độ, loại câu của quy tắc, không nằm trong `excludeQuestionIds` và chưa được quy tắc trước đó bốc. Câu chưa phân loại không bao giờ được bốc.
- **Cách bốc:** mỗi quy tắc chạy một truy vấn JPQL lấy **danh sách ID** khớp điều kiện, xáo trong Java (`Collections.shuffle`) rồi lấy `count` ID đầu. Ngân hàng của một giáo viên chỉ vài nghìn câu nên lấy ID rồi xáo là đủ nhanh, không cần `ORDER BY random()` native.
- **Thiếu câu thì không bốc gì cả.** Nếu có quy tắc nào không đủ câu, trả lỗi `AUTO_PICK_NOT_ENOUGH` (409), `detail` liệt kê các quy tắc bị thiếu, mỗi quy tắc ghi số cần và số có, ví dụ "Số hữu tỉ, Vận dụng: cần 3, chỉ có 1". Bốc một phần dễ làm giáo viên tưởng đề đã đủ ma trận.
- Đề sau khi bốc là đề tĩnh: mở nhiều kỳ thi từ một đề thì các kỳ thi có cùng bộ câu. Mỗi học sinh nhận thứ tự khác nhau nhờ đảo câu, đảo đáp án đã có.

### 5. Chụp phân loại vào bản đề của kỳ thi

- `ExamSnapshotQuestion` thêm `topicId`, `topicName`, `subjectName`, `difficulty` (đều có thể rỗng). Khi mở kỳ thi, `examination` chép vào các cột mới cùng tên của `exam_session_question`, như mọi trường khác của bản chụp (ADR-0003). `topic_id` chỉ là ID để gom nhóm, không có foreign key xuyên module.
- Chụp **tên** chứ không chỉ ID: giáo viên đổi tên hay xóa chuyên đề sau đó thì kết quả kỳ thi cũ vẫn hiện đúng tên lúc thi.
- Chụp ngay từ bây giờ, dù chưa có màn thống kê: bản chụp chỉ ghi một lần lúc mở, kỳ thi mở trước khi có các cột này sẽ mãi không có dữ liệu chuyên đề. Kỳ thi cũ có các cột rỗng.
- Bài làm của học sinh (`GET /api/exam/attempts/{id}`) trả `difficulty` của từng câu, kể cả khi đang làm, để màn làm bài hiện nhãn Biết / Hiểu / Vận dụng cạnh số câu; mức độ không tiết lộ đáp án. Tên chuyên đề, tên môn không trả cho học sinh.
- Ngoài mức độ, các trường này **không gửi xuống trình duyệt học sinh** khi đang làm bài.
- Bài làm giáo viên xem (`GET /api/exam/sessions/{id}/attempts/{attemptId}`) trả `topicName` và `difficulty` của từng câu. Trang xem bài hiện chúng cạnh số câu; ô "Xem nhanh" trên danh sách kết quả gom điểm **của một bài làm** theo chuyên đề, tính ở trình duyệt từ chính bài làm đó (câu chưa phân loại gom thành một nhóm). Thống kê theo chuyên đề cho cả kỳ thi vẫn là tính năng sau.

## Phương án đã cân nhắc

- **Chỉ dùng nhãn (tag) tự do:** linh hoạt nhưng không bốc theo ma trận được (cùng một chuyên đề, giáo viên gắn nhãn mỗi lúc một kiểu), và không gom được thống kê. Nhãn có thể thêm sau, bổ sung cho cây chứ không thay.
- **Cây lồng nhiều cấp như thư mục đề:** linh hoạt hơn, nhưng quy tắc bốc phải hiểu "chuyên đề và mọi chuyên đề con", màn lọc và thống kê phức tạp hơn. Hai tầng đủ cho ma trận đề phổ thông.
- **Cây môn, chuyên đề dùng chung toàn hệ thống (admin quản lý):** câu của các giáo viên so được với nhau, nhưng cần người quản lý danh mục và không khớp cách mỗi giáo viên chia chương. Ngân hàng câu hỏi chưa chia sẻ giữa giáo viên nên chưa cần.
- **Thang Dễ, Trung bình, Khó:** quen thuộc, nhưng không khớp ma trận đề của Bộ, giáo viên phải tự quy đổi. **Thang 4 mức** (Nhận biết, Thông hiểu, Vận dụng, Vận dụng cao) là thang của chương trình cũ; đề theo GDPT 2018 đã dùng 3 mức.
- **Gán mức độ mặc định cho câu cũ:** không có dữ liệu rỗng, nhưng là dữ liệu sai mà không phân biệt được với dữ liệu giáo viên chọn thật.
- **API bốc câu ghi thẳng vào `design_exam_question`:** ít bước hơn một chút, nhưng có hai đường ghi đề, và câu đang soạn chưa lưu trên màn hình có thể bị ghi đè.
- **Đề động theo công thức** (lưu quy tắc `design_exam_rule`, bốc lúc mở kỳ thi hoặc lúc từng học sinh vào thi): mỗi ca thi có bộ câu khác hẳn, nhưng giáo viên không xem trước được đề sẽ thi, độ khó giữa các học sinh không bằng nhau, và đổi ý nghĩa của "đề thi" ở cả `examdesign` lẫn `examination`. Cần thì viết ADR riêng.
- **Câu hỏi chùm (đoạn văn, bài nghe dùng chung cho nhiều câu) và phần thi có tên:** chưa làm trong ADR này. Đề hiện tại chủ yếu là Toán; câu đúng sai (ADR-0034) đã gom đoạn dẫn với 4 ý, và phần suy ra từ loại câu đủ cho đề THPT.

## Hệ quả

- (+) Tìm câu theo môn, chuyên đề, mức độ; ít soạn trùng câu.
- (+) Ra đề theo ma trận bằng vài quy tắc, giáo viên vẫn xem và sửa đề trước khi mở kỳ thi.
- (+) Kỳ thi mở sau khi triển khai đã có dữ liệu để thống kê điểm yếu theo chuyên đề.
- (+) Kiến trúc 3 tầng, cách lưu đề và luồng mở kỳ thi giữ nguyên; `examination` chỉ thêm cột vào bản chụp.
- (−) Thêm 2 bảng, màn quản lý môn và chuyên đề, bộ lọc và thao tác phân loại hàng loạt.
- (−) Ngân hàng câu cũ chưa phân loại: giáo viên phải tự phân loại thì mới bốc được các câu đó.
- (−) Thêm loại câu hay mức độ sau này cần migration đổi `CHECK`.
- Chưa làm: thống kê theo chuyên đề cho cả kỳ thi, nhãn tự do, câu hỏi chùm, phần thi có tên, đề động theo công thức, chia sẻ cây giữa giáo viên.
- Xem lại khi: giáo viên cần cây sâu hơn 2 tầng, nhiều giáo viên cần dùng chung ngân hàng, hoặc cần mỗi ca thi một bộ câu khác nhau.
