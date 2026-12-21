# ADR-0036: Hình trong từng lựa chọn và từng ý của câu đúng sai

- **Trạng thái:** Đề xuất
- **Ngày:** 2026-12-21
- **Liên quan:** [ADR-0003](0003-snapshot-de-khi-mo-ky-thi.md) (kỳ thi chụp đề lúc mở), [ADR-0023](0023-anh-cau-hoi-luu-tren-o-dia.md) (ảnh câu hỏi lưu file), [ADR-0033](0033-trac-nghiem-nhieu-dap-an.md) (trắc nghiệm nhiều đáp án), [ADR-0034](0034-cau-dung-sai-va-trong-so-cau.md) (câu đúng sai)

## Bối cảnh

ADR-0023 cho mỗi câu một hình, hiện dưới nội dung câu, và ghi "xem lại khi cần ảnh trong lựa chọn". Đề Toán, Lý hay có câu mà các lựa chọn chính là hình: "Đồ thị nào dưới đây là đồ thị của hàm số…", "Hình nào có trục đối xứng…". Ghép bốn đồ thị vào một hình của câu rồi gõ "A. Hình 1" thì học sinh khó so, và đảo đáp án làm lệch chữ "Hình 1" với vị trí A.

## Quyết định

- **Mỗi lựa chọn có thể có một hình**, hiện dưới chữ của lựa chọn. Áp dụng cho câu một đáp án, câu nhiều đáp án và 4 ý của câu đúng sai. Câu trả lời ngắn không có lựa chọn nên không có.
- **Chữ của lựa chọn được để trống khi lựa chọn có hình** (lựa chọn chỉ là một đồ thị). Lựa chọn không hình thì vẫn bắt buộc có chữ. Câu vẫn bắt buộc có nội dung.
- **Lưu:** cột `option_image_keys_json` (TEXT, có thể rỗng) ở `design_question` và `exam_session_question`: mảng JSON dài bằng số lựa chọn, phần tử là key ảnh hoặc `null`. Câu không có hình lựa chọn nào thì cột rỗng, không lưu mảng toàn `null`.
- **File ảnh dùng y như ADR-0023:** tải lên qua `POST /api/design/images`, key UUID, file không bao giờ bị sửa, đọc qua `GET /api/files/{key}` không cần đăng nhập. Lưu câu thì kiểm tra từng key đúng dạng và file đã có.
- **Bản chụp đề** chép mảng key như chép key ảnh của câu; đổi hình lựa chọn sau khi mở kỳ thi không đổi đề đang thi.
- **Đảo đáp án** đảo hình cùng lựa chọn: hình luôn đi với lựa chọn của nó, dù hiện ở vị trí A hay D.
- **API:**
  - Gửi lên: `optionImageKeys` trong yêu cầu tạo, sửa câu; bỏ trống hoặc `null` là không có hình nào.
  - Trả về cho giáo viên khi xem câu: `optionImageKeys` (để gửi lại khi sửa) và `optionImageUrls`.
  - Trả về ở màn làm bài, màn xem bài, danh sách câu của kỳ thi: `optionImageUrls`, cùng thứ tự với `options` đang hiện. Không có hình nào thì `null`.
- **Nhập nhiều câu bằng cách dán text:** đáp án chỉ có hình thì ghi `A.` rồi để trống; hình gắn vào từng đáp án ở phần xem trước. Câu có đáp án trống chữ không được báo trùng, vì không so được hình.

## Phương án đã cân nhắc

- **Ghép mọi hình vào một hình của câu:** không cần đổi gì, nhưng hình nhỏ khó so và đảo đáp án làm lệch nhãn trong hình.
- **Cú pháp chèn ảnh trong chữ, ví dụ `![](key)`:** linh hoạt (chèn được giữa đoạn chữ), nhưng phải viết bộ đọc cú pháp cho cả nội dung lẫn lựa chọn, và phải kiểm tra key nằm trong chữ khi lưu. Một hình mỗi lựa chọn là đủ cho đề trắc nghiệm.
- **Bảng riêng cho lựa chọn (mỗi lựa chọn một dòng):** đúng dạng chuẩn hóa hơn, nhưng lựa chọn đang lưu thành mảng JSON trong câu; tách bảng là đổi lại toàn bộ cách lưu, chấm và đảo đáp án chỉ để thêm một trường.

## Hệ quả

- (+) Soạn được câu chọn đồ thị, chọn hình; đảo đáp án vẫn đúng.
- (+) Không thêm bảng, không đổi cách chấm: chấm vẫn theo vị trí lựa chọn.
- (−) Mảng key phải luôn dài bằng mảng lựa chọn; mọi chỗ đổi số lựa chọn phải đổi cả hai.
- (−) File thừa vẫn tích lại như ADR-0023 (đổi hình lựa chọn là thêm một file).
- (−) Nhập nhiều câu có đáp án là hình thì hệ thống không phát hiện được câu trùng.
