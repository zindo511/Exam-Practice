# ADR-0034: Câu trắc nghiệm đúng sai chấm từng phần, trọng số điểm cho từng câu trong đề

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-16
- **Liên quan:** [ADR-0016](0016-moi-cau-mot-diem-quy-ve-thang-10.md) (mỗi câu 1 điểm, bị thay thế một phần), [ADR-0025](0025-cau-hoi-tra-loi-ngan.md) (câu trả lời ngắn), [ADR-0027](0027-sua-dap-an-va-huy-cau-trong-ky-thi.md) (sửa đáp án, chấm lại), [ADR-0033](0033-trac-nghiem-nhieu-dap-an.md) (câu nhiều đáp án)

## Bối cảnh

Giáo viên muốn ra đề giống đề thi tốt nghiệp THPT (định dạng từ năm 2025). Đề có ba phần:

| Phần | Dạng câu | Ví dụ điểm mỗi câu (Toán) | Đã có |
|---|---|---|---|
| I | Chọn 1 trong 4 đáp án | 0,25 | `SINGLE_CHOICE` |
| II | Đúng sai: một đoạn dẫn và 4 ý a, b, c, d; mỗi ý chọn Đúng hoặc Sai | tối đa 1 | chưa có |
| III | Trả lời ngắn | 0,5 | `SHORT_ANSWER` |

Câu đúng sai được **điểm từng phần** theo số ý đúng: đúng 1 ý được 0,1 điểm, 2 ý được 0,25, 3 ý được 0,5, cả 4 ý được 1 điểm.

Hai điều hệ thống hiện tại chưa làm được:
- **Chưa có câu đúng sai.** `MULTIPLE_CHOICE` (ADR-0033) không thay được: câu đó coi ý không chọn là sai và chấm đúng hết mới có điểm. Ở câu đúng sai, học sinh phải trả lời từng ý, ý bỏ trống là chưa trả lời, và mỗi câu có 5 mức điểm.
- **Mọi câu nặng như nhau.** ADR-0016: mỗi câu 1 điểm, `score = số câu đúng / tổng số câu × max_score`. Đề THPT thì mỗi phần có điểm khác nhau, và điểm khác nhau theo môn: câu trả lời ngắn môn Toán được 0,5, môn Vật lý, Hóa học được 0,25.

Ràng buộc:
- Ứng dụng đã chạy production. Điểm của các bài đã chấm không được thay đổi, kể cả khi chấm lại (ADR-0027).
- Giữ cách làm đơn giản: không thêm khái niệm mới khi chưa cần.

## Quyết định

### 1. Loại câu `TRUE_FALSE`

- Thêm `TRUE_FALSE` vào enum và `CHECK` của cột `type` ở `design_question` và `exam_session_question`.
- **Nội dung câu** (`content`) là đoạn dẫn. **4 ý** lưu ở `options_json` như lựa chọn của câu trắc nghiệm. Câu đúng sai luôn có **đúng 4 ý**, vì bảng điểm từng phần chỉ định nghĩa cho 4 ý. Mỗi ý viết được LaTeX như các lựa chọn khác (ADR-0021).
- **Đáp án đúng** lưu ở cột mới `correct_flags_json`: mảng 4 giá trị `true`/`false` theo thứ tự ý, ví dụ `[true,false,true,true]`. `CHECK` giữ cho mỗi loại câu chỉ có cột đáp án của loại đó, như ADR-0033. Bản đề của kỳ thi có thêm `original_correct_flags_json` theo ADR-0027.
- **Không đảo thứ tự 4 ý**, kể cả khi kỳ thi bật đảo đáp án. Ý sau có thể dùng kết quả của ý trước (ví dụ "từ ý b, suy ra…"), các ý thường xếp từ dễ đến khó, và đề THPT giữ nguyên thứ tự a, b, c, d. `AttemptOrder` bỏ qua câu đúng sai như với câu trả lời ngắn. Bản thân câu vẫn được đảo vị trí với các câu đúng sai khác trong cùng phần (mục 7).

### 2. Bài làm và nộp đáp án

- Thêm cột `exam_answer.true_false_json`: mảng 4 phần tử, mỗi phần tử là `true`, `false` hoặc `null` (chưa trả lời ý đó). Mỗi dòng `exam_answer` có đúng một trong `selected_option`, `text_answer`, `selected_options_json`, `true_false_json`.
- Vẫn dùng `PUT /api/exam/attempts/{id}/answers/{questionId}`, body gửi `trueFalse`, ví dụ `{ "trueFalse": [true, null, false, true] }`. Mảng phải đủ 4 phần tử. Gửi sai loại báo `ANSWER_TYPE_MISMATCH`. Gửi mảng toàn `null` là xóa đáp án: câu thành bỏ trống, giống mảng rỗng ở câu nhiều đáp án.
- **Giao diện làm bài** hiện câu đúng sai theo 3 trạng thái trên bảng số câu:
  - **chưa làm**: chưa chọn ý nào;
  - **làm dở**: đã chọn 1–3 ý, còn ý bỏ trống; ô số câu hiện khác hẳn ô đã làm, ví dụ tô nửa màu hoặc có chấm ở góc;
  - **đã làm**: đã chọn đủ 4 ý.

  Câu làm dở được tính vào số câu đã làm. Khi bấm nộp bài, hộp xác nhận báo riêng các câu đúng sai còn ý bỏ trống, ví dụ "Còn 2 câu chưa làm, 1 câu đúng sai còn ý bỏ trống (câu 15)". Mục đích là để học sinh không bỏ sót ý, vì ý bỏ trống tính là sai (mục 3). Giao diện tự suy ra trạng thái từ đáp án đã chọn, backend và API không đổi.

### 3. Chấm câu đúng sai theo bảng điểm THPT

Mỗi câu được chấm ra **tỉ lệ đạt** từ 0 đến 1, nhân với điểm của câu (mục 4):

| Số ý đúng | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| Tỉ lệ đạt | 0 | 0,1 | 0,25 | 0,5 | 1 |

- Ý bỏ trống (`null`) tính là sai.
- Các loại câu khác chỉ có tỉ lệ đạt 0 hoặc 1, như hiện tại.
- Câu đã hủy (ADR-0027) có tỉ lệ đạt 1 với mọi bài, kể cả bài bỏ trống câu đó.
- Bảng này cố định trong code, giáo viên không chỉnh. Khi cần cách chấm khác thì viết ADR mới.

### 4. Trọng số điểm cho từng câu trong đề

Đây là hướng mở rộng mà ADR-0016 đã ghi ở phần Hệ quả.

- Thêm cột `weight INTEGER NOT NULL DEFAULT 1` ở `design_exam_question`, có `CHECK (weight BETWEEN 1 AND 100)`. Khi mở kỳ thi, trọng số được chép sang cột `weight` của `exam_session_question`, cùng bản chụp đề (ADR-0003).
- Trọng số là **số nguyên tương đối**, không phải điểm thật. Điểm thật quy về thang của kỳ thi nên không có chuyện chia không hết như ADR-0016 đã tránh. Ví dụ để được điểm như đề THPT với thang 10:
  - Toán: Phần I trọng số 1, Phần II trọng số 4, Phần III trọng số 2. Tổng 12×1 + 4×4 + 6×2 = 40, nên mỗi câu Phần I được 10 × 1/40 = 0,25 điểm, Phần II được 1 điểm, Phần III được 0,5 điểm.
  - Vật lý: Phần I trọng số 1, Phần II trọng số 4, Phần III trọng số 1. Tổng 18 + 16 + 6 = 40, nên mỗi câu Phần III được 0,25 điểm.
- Ghép đề: `PUT /api/design/exams/{id}/questions` đổi body từ danh sách `questionId` thành danh sách `{ "questionId": ..., "weight": ... }`. Bỏ trống `weight` thì lấy 1. Giao diện ghép đề có thao tác "đặt trọng số cho mọi câu cùng loại" và hiện điểm quy đổi của mỗi câu theo thang 10, để giáo viên không phải nhập từng câu.
- Trọng số chỉ sửa được trên đề. Kỳ thi đã mở không sửa được trọng số. Thao tác điều chỉnh của ADR-0027 chỉ sửa đáp án và hủy câu.

### 5. Công thức điểm bài

Điểm bài tính qua 3 bước:

1. **Điểm đạt của từng câu** = trọng số của câu × tỉ lệ đạt (mục 3). Câu chọn 1 đáp án, nhiều đáp án và trả lời ngắn có tỉ lệ đạt 1 nếu đúng, 0 nếu sai hoặc bỏ trống. Câu đúng sai có tỉ lệ đạt theo số ý đúng.
2. **Cộng lại** để được *tổng điểm đạt* của bài. Tổng trọng số của mọi câu trong đề là *tổng tối đa*.
3. **Quy về thang điểm** của kỳ thi:

```
score = tổng điểm đạt × max_score / tổng tối đa
```

**Ví dụ:** đề Toán, thang 10, trọng số Phần I là 1, Phần II là 4, Phần III là 2, nên tổng tối đa là 12×1 + 4×4 + 6×2 = 40. Một học sinh làm như sau:

| Phần | Kết quả | Điểm đạt |
|---|---|---|
| I (12 câu, trọng số 1) | Đúng 10 câu | 10 × 1 = 10 |
| II (4 câu, trọng số 4) | Một câu đúng 4 ý, một câu 3 ý, một câu 2 ý, một câu 1 ý | 4×1 + 4×0,5 + 4×0,25 + 4×0,1 = 7,4 |
| III (6 câu, trọng số 2) | Đúng 4 câu | 4 × 2 = 8 |
| **Cộng** | | **25,4 / 40** |

`score = 25,4 × 10 / 40 = 6,35`. Tính theo điểm thật của đề THPT cũng ra như vậy: Phần I được 10 × 0,25 = 2,5, Phần II được 1 + 0,5 + 0,25 + 0,1 = 1,85, Phần III được 4 × 0,5 = 2, cộng lại 6,35. `correct_count` của bài là 10 + 1 + 4 = 15 câu đúng hoàn toàn.

**Đề cũ vẫn ra điểm như trước:** mọi câu có trọng số 1 và chỉ có tỉ lệ đạt 0 hoặc 1. Khi đó tổng điểm đạt chính là số câu đúng và tổng tối đa là số câu, nên công thức trở thành `số câu đúng × max_score / tổng số câu`, đúng như ADR-0016. Ví dụ đề 30 câu, đúng 7 câu, thang 10: 7 × 10 / 30 = 2,33 như cũ. Dữ liệu cũ nhận trọng số 1 qua `DEFAULT`, nên điểm của bài đã chấm không đổi, kể cả khi chấm lại.

**Cách tính trong code:** dùng `BigDecimal`. Nhân `max_score` trước rồi mới chia cho tổng tối đa, và chỉ làm tròn một lần ở cuối: 2 chữ số thập phân, `HALF_UP` như ADR-0016. Không làm tròn ở bước giữa, vì làm tròn giữa chừng có thể làm điểm lệch 0,01 so với cách tính cũ.
- `correct_count` giữ nghĩa **số câu đúng hoàn toàn**: câu đúng sai chỉ được đếm khi đúng cả 4 ý. Màn kết quả vẫn hiện "đúng hoàn toàn 21/30 câu". Nhưng khi trọng số khác nhau, con số này không còn suy ra được điểm, nên điểm phải lấy từ `score`.
- Kết quả từng câu (`AttemptResponse.Item`) thêm `earnedPoints` và `maxPoints` theo thang của kỳ thi, làm tròn 2 chữ số, chỉ có khi kỳ thi cho xem đáp án. Các số này chỉ để hiển thị. Cộng các số đã làm tròn có thể lệch `score` 0,01, nên tổng điểm luôn lấy từ `score`. `correct` của từng câu vẫn nghĩa là đúng hoàn toàn.
- `Grading` đổi từ đếm câu đúng sang cộng điểm: `AnswerKey` trả về tỉ lệ đạt thay vì `boolean matches(...)`, và mỗi câu mang theo `weight`.

### 6. Sửa đáp án trong kỳ thi và nhập bằng dán text

- `PUT .../answer-key` (ADR-0027) nhận `correctFlags` cho câu đúng sai, rồi chấm lại theo công thức mới như các loại câu khác.
- Nhập bằng dán text (ADR-0033): khối có dòng ý `a)`, `b)`, `c)`, `d)` và dòng đáp án gồm 4 ký tự `Đ`/`S` (`Đáp án: Đ S Đ Đ` hoặc `Đáp án: ĐSĐĐ`) là câu đúng sai.

### 7. Phần của đề suy ra từ loại câu, đảo câu chỉ trong từng phần

- **Không lưu khái niệm "phần".** Đề vẫn là một danh sách câu có thứ tự. Một **phần** là một khối các câu **cùng loại đứng liền nhau** trong đề, hệ thống tự suy ra. Giáo viên muốn đề như THPT thì xếp câu trắc nghiệm trước, rồi câu đúng sai, rồi câu trả lời ngắn:

  ```
  Câu 1–12   trắc nghiệm 1 đáp án   → phần 1
  Câu 13–16  đúng sai               → phần 2
  Câu 17–22  trả lời ngắn           → phần 3
  ```

- **Giao diện làm bài** hiện tiêu đề ở đầu mỗi phần, ví dụ "Phần II: Câu trắc nghiệm đúng sai", suy ra từ loại câu.
- Màn kết quả của học sinh, trang giáo viên xem bài và ô "Xem nhanh" cũng chia câu theo phần, kèm điểm của từng phần (cộng điểm các câu trong phần). Đề chỉ có một loại câu thì không hiện phần. Cách chia nằm ở frontend (`examParts.ts`), không thêm trường nào vào API.
- **Đảo câu chỉ trong từng phần.** Khi kỳ thi bật đảo câu, câu chỉ đổi chỗ với các câu cùng phần. Các phần giữ nguyên thứ tự: phần 1 luôn trước phần 2. Câu của phần này không bao giờ sang phần khác.
- **Cách làm trong `AttemptOrder`:** chia danh sách câu gốc thành các phần, tạo **một** `Random(questionOrderSeed)` rồi lần lượt đảo từng phần bằng nó, theo thứ tự các phần. Đề chỉ có một loại câu thì cả đề là một phần, nên thứ tự ra **đúng như cách đảo cũ** với cùng seed.
- **Bài làm cũ:** thứ tự câu không được lưu mà tính lại từ seed mỗi lần đọc bài. Vì vậy với đề trộn nhiều loại câu, cách đảo mới cho bài làm cũ ra thứ tự khác lúc làm. Chấp nhận điều này, không thêm cột ghi phiên bản cách đảo:
  - Đáp án lưu theo câu gốc, nên điểm, chấm lại, thống kê và màn giáo viên xem bài (theo thứ tự gốc) không bị ảnh hưởng.
  - Chỉ màn học sinh xem lại bài của mình hiện thứ tự khác lúc làm. Câu, đáp án đã chọn và kết quả từng câu vẫn đúng.
  - **Triển khai lúc không có kỳ thi nào đang mở**, để học sinh đang làm bài không thấy câu bị xáo giữa chừng.
- Giáo viên xếp xen kẽ loại câu (trắc nghiệm, trả lời ngắn, trắc nghiệm…) thì mỗi câu là một phần riêng và gần như không được đảo. Muốn đảo nhiều thì xếp các câu cùng loại liền nhau.

## Phương án đã cân nhắc

- **Dùng `MULTIPLE_CHOICE` cho câu đúng sai:** không phân biệt được ý "Sai" và ý chưa trả lời, và chỉ chấm được đúng hết mới có điểm.
- **Tách mỗi ý thành một câu `SINGLE_CHOICE` hai lựa chọn Đúng/Sai:** không cần loại câu mới, nhưng mất đoạn dẫn chung và không chấm được bảng 0,1 / 0,25 / 0,5 / 1, vì bảng này tính theo số ý đúng của cả câu.
- **Số ý tùy chọn (2–6) thay vì đúng 4:** linh hoạt hơn, nhưng phải tự đặt bảng điểm từng phần cho mỗi số ý. Đề THPT luôn có 4 ý. Mở rộng sau nếu giáo viên cần.
- **Điểm theo loại câu đặt ở đề hoặc kỳ thi** (ví dụ "câu đúng sai được 1 điểm"): ít trường phải nhập hơn, nhưng không cho câu khó nặng hơn câu dễ cùng loại. Trọng số từng câu cùng thao tác "đặt cho mọi câu cùng loại" trên giao diện cũng nhanh như vậy mà linh hoạt hơn.
- **Lưu điểm thật của từng câu (số thập phân):** chính là phương án ADR-0016 đã bỏ, vì giáo viên phải tự chia sao cho tổng đúng bằng thang điểm.
- **Trọng số đặt ở câu trong ngân hàng:** một câu có thể nằm trong đề Toán (trả lời ngắn 0,5) và đề luyện tập khác với cách tính điểm khác. Trọng số là cách chấm của một đề nên đặt ở `design_exam_question`.
- **Thêm bảng "phần" cho đề** (giáo viên đặt tên phần, gán câu vào phần): đặt được phần tùy ý, ví dụ hai phần cùng là trắc nghiệm, nhưng thêm một thực thể, thêm API và màn hình. Đề THPT có mỗi phần một loại câu nên suy ra từ loại câu là đủ.
- **Giữ cách đảo cũ (trộn mọi câu):** không đổi thứ tự bài làm cũ, nhưng bật đảo câu thì các phần bị trộn lẫn, không ra được đề như THPT.
- **Lưu phiên bản cách đảo trên bài làm** (bài cũ đảo kiểu cũ, bài mới đảo trong phần): bài cũ xem lại vẫn đúng thứ tự lúc làm, nhưng thêm một cột và hai cách đảo song song trong code mãi mãi. Các kỳ thi cũ đã kết thúc và chỉ màn xem lại bị đổi thứ tự, nên không đáng.

## Hệ quả

- (+) Ra được đề có cấu trúc và cách tính điểm như đề thi tốt nghiệp THPT.
- (+) Điểm của các bài đã chấm không đổi. Đề cũ vẫn chấm như trước vì mọi câu có trọng số 1.
- (+) Trọng số dùng được cho mọi đề, không riêng đề THPT: câu khó có thể nặng điểm hơn câu dễ.
- (−) `Grading`, kết quả bài làm, chấm lại và màn ghép đề đều phải sửa. API ghép đề đổi hình dạng body. Giao diện cùng repo nên đổi cùng lúc được.
- (−) `correct_count` không còn suy ra được điểm khi trọng số khác nhau. Màn kết quả phải lấy điểm từ `score`.
- (−) Thêm một loại câu nên các màn soạn câu, làm bài, xem kết quả, sửa đáp án đều có thêm một nhánh.
- (+) Bật đảo câu vẫn giữ được cấu trúc phần như đề THPT.
- (−) Bài làm cũ của đề trộn nhiều loại câu, khi học sinh xem lại, hiện thứ tự câu khác lúc làm. Phải triển khai lúc không có kỳ thi đang mở.
- (−) Phần chỉ suy ra từ loại câu: không có hai phần liền nhau cùng loại, và đề xếp xen kẽ loại câu gần như không được đảo.
- Xem lại khi giáo viên cần câu đúng sai có số ý khác 4, cần chia phần không theo loại câu, hoặc cần sửa trọng số sau khi kỳ thi đã mở.
