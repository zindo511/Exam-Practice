# ADR-0021: Công thức toán viết bằng LaTeX trong text, hiển thị bằng KaTeX

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-11-30

## Bối cảnh

Đề toán, lý, hóa cần công thức: phân số, căn, mũ, tích phân, hệ phương trình. Nội dung câu hỏi và lựa chọn hiện là text thuần (`content`, `options_json` kiểu `TEXT`). Công thức được lưu cùng dữ liệu câu hỏi và được chụp vào snapshot kỳ thi, nên định dạng lưu khó đổi về sau.

## Quyết định

- **Định dạng lưu:** công thức viết bằng LaTeX ngay trong text của câu hỏi và lựa chọn.
  - `$...$`: công thức trong dòng.
  - `$$...$$`: công thức đứng riêng một dòng, được phép viết trên nhiều dòng.
  - `\$`: dấu đô la thật.
  - Dấu `$` không có dấu đóng, hoặc công thức rỗng, được giữ nguyên là chữ, để câu cũ có `$` vẫn hiện đúng.
  - `**...**`: chữ đậm, để nhấn vài từ như "**không**". Hai dấu phải cùng dòng, sát chữ bên trong; phần đậm chứa được công thức. Dấu lẻ hoặc đứng rời giữ nguyên là chữ.
  - `` `...` ``: code trong dòng, dùng được cả trong lựa chọn. Hai dấu phải cùng dòng; `$` và `**` bên trong là chữ thường. Dấu lẻ giữ nguyên là chữ.
  - Đoạn giữa hai dòng ` ``` `: khối code cho đề tin học, dòng mở được ghi tên ngôn ngữ. Hiện bằng phông đều nét, giữ nguyên thụt dòng và dòng trống; `$` và `**` bên trong là chữ thường. Thiếu dòng đóng thì giữ nguyên là chữ. Dùng trong nội dung và lời giải; ô nhập lựa chọn chỉ có một dòng nên không dùng được.
  - Không hỗ trợ cú pháp Markdown nào khác.
- **Backend và database không đổi.** Backend không đọc hay kiểm tra LaTeX; giới hạn độ dài giữ như cũ.
- **Hiển thị bằng KaTeX** qua component `shared/math/MathText`, dùng ở mọi chỗ hiện nội dung câu hỏi và lựa chọn.
  - Phần chữ do React hiện như thường; chỉ HTML do KaTeX sinh ra mới được chèn thẳng vào trang. KaTeX tự escape đầu vào, `trust: false` chặn các lệnh nhúng link hay HTML. Đây là ngoại lệ duy nhất cho quy tắc "không chèn HTML thô" ở [ADR-0020](0020-giao-dien-react-chia-theo-cum.md).
  - Công thức gõ sai thì hiện chữ đỏ (`throwOnError: false`), trang không bị vỡ.
  - `\frac` được hiểu như `\dfrac`: phân số trong dòng cũng in cỡ đầy đủ như sách giáo khoa. Cỡ nhỏ mặc định của KaTeX làm tử và mẫu sát gạch ngang, có số mũ là đè lên gạch. Cần phân số nhỏ thì gõ `\tfrac`.
- **Form soạn câu có phần xem trước** khi nội dung có `$`.

## Phương án đã cân nhắc

- **MathJax:** hỗ trợ nhiều lệnh hơn và đọc màn hình tốt hơn, nhưng chậm hơn và hiển thị không đồng bộ, dễ nháy khi màn làm bài và màn giám sát tải lại định kỳ. Đề phổ thông không cần các lệnh chỉ MathJax có.
- **Ảnh công thức:** không sửa, không tìm được, mờ khi phóng to.
- **Lưu MathML hoặc định dạng riêng của MathType:** không ai gõ tay được; bị khóa vào một công cụ.
- **Trường riêng cho công thức, hoặc lưu dạng cây (JSON):** phải đổi schema và API, không xen công thức vào giữa câu chữ một cách tự nhiên.
- **Dùng `\(...\)` thay cho `$...$`:** không lẫn với dấu đô la, nhưng dài và giáo viên ít quen hơn.

## Hệ quả

- (+) Không đổi backend, schema hay dữ liệu cũ.
- (+) LaTeX là chuẩn chung: MathType copy ra được, đổi thư viện hiển thị không phải đổi dữ liệu.
- (+) Sau này thêm thanh chèn ký hiệu hay bộ gõ trực quan (MathLive) mà vẫn lưu LaTeX.
- (−) Giáo viên phải biết gõ LaTeX hoặc copy từ MathType.
- (−) Text có `$` theo cặp sẽ bị hiểu là công thức; muốn viết đô la thật phải gõ `\$`.
- (−) KaTeX làm file tải lần đầu lớn thêm (JS khoảng 270 KB chưa gzip, cùng font).
- (−) Tìm kiếm câu hỏi so trên text LaTeX gốc, không trên công thức đã hiển thị.
- Xem lại khi: giáo viên cần lệnh KaTeX không hỗ trợ, hoặc phản hồi rằng gõ LaTeX quá khó (khi đó thêm bộ gõ trực quan).
