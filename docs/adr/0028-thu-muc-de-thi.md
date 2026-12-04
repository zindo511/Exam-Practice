# ADR-0028: Xếp đề thi vào thư mục lồng nhau của từng giáo viên

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-05
- **Liên quan:** [ADR-0004](0004-public-api-va-chieu-phu-thuoc.md) (ranh giới module), [ADR-0003](0003-snapshot-de-khi-mo-ky-thi.md) (kỳ thi chụp đề lúc mở)

## Bối cảnh

Trang "Đề thi" là một bảng phẳng mọi đề của giáo viên, chỉ tìm được theo tên. Giáo viên dạy nhiều lớp, nhiều khối, mỗi học kỳ vài chục đề, nên danh sách nhanh chóng lẫn lộn: đề của 10A1 nằm cạnh đề của 12C3, phải nhớ tên mới tìm ra.

Giáo viên cần xếp đề theo cách mình quen, thường là khối, lớp, học kỳ, chương (ví dụ `Khối 10 › 10A1 › Học kỳ 1`).

## Quyết định

### Thư mục

- Bảng mới `design_exam_folder` trong `examdesign`: `id`, `teacher_id`, `parent_id` (rỗng là thư mục gốc), `name`, `created_at`, `updated_at`. Thư mục **chỉ để sắp xếp**: không gắn với học sinh, không đổi ai được vào kỳ thi.
- Mỗi giáo viên một cây thư mục riêng, không chia sẻ.
- **Lồng nhiều cấp, tối đa 5 cấp**: đủ cho khối › lớp › học kỳ › chương, và giữ cây dễ nhìn trên màn hình nhỏ.
- Tên 1–100 ký tự, cắt khoảng trắng hai đầu; **không trùng tên với thư mục cùng cha** (so không phân biệt hoa thường), kiểm tra ở service.
- Thao tác: tạo, đổi tên, chuyển sang thư mục cha khác, xóa.
  - Chuyển thư mục: không được chuyển vào chính nó hoặc thư mục con của nó, và cây sau khi chuyển vẫn không quá 5 cấp.
  - **Chỉ xóa được thư mục rỗng** (không có thư mục con, không có đề chưa lưu trữ). Không xóa dây chuyền, để không lỡ tay mất cả cây đề.
- `parent_id` có foreign key tới chính bảng (cùng module nên được phép); entity chỉ giữ `parentId`, không dùng `@ManyToOne`.

### Đề thuộc thư mục

- `design_exam` thêm `folder_id`. **Đề chưa lưu trữ luôn thuộc đúng một thư mục**: tạo đề phải chọn thư mục; chuyển đề sang thư mục khác bất cứ lúc nào.
- Đề đã lưu trữ (xóa mềm) không hiện ở đâu nữa, nên không giữ thư mục rỗng chỉ vì chúng: xóa thư mục thì đề đã lưu trữ trong đó bỏ `folder_id`. Ràng buộc: `CHECK (archived_at IS NOT NULL OR folder_id IS NOT NULL)`.
- Migration: mỗi giáo viên đang có đề được tạo một thư mục gốc **"Đề chưa phân loại"** và mọi đề cũ vào đó. Giáo viên tự xếp lại sau.
- Kỳ thi không cần biết thư mục: kỳ thi chụp đề lúc mở (ADR-0003), `ExamSummary`/`ExamSnapshot` giữ nguyên, `examination` không đổi.

### API (`examdesign`)

- `GET /api/design/exam-folders`: mọi thư mục của giáo viên, **danh sách phẳng** (`id`, `parentId`, `name`, `examCount` là số đề trực tiếp trong thư mục). Giao diện tự dựng cây; mỗi giáo viên chỉ vài chục thư mục nên không phân trang.
- `POST /api/design/exam-folders` (`name`, `parentId`), `PUT /api/design/exam-folders/{id}` (`name`, `parentId`), `DELETE /api/design/exam-folders/{id}`.
- `GET /api/design/exams?folderId=`: đề nằm trực tiếp trong thư mục. Có `keyword` thì tìm **mọi thư mục**, mỗi đề trả kèm `folderId` để giao diện hiện đường dẫn.
- Tạo đề nhận thêm `folderId` (bắt buộc); `PUT /api/design/exams/{id}/folder` để chuyển đề.
- Lỗi mới: thư mục không tồn tại, trùng tên, vượt số cấp, chuyển vào chính nó hoặc thư mục con, thư mục còn nội dung khi xóa.

### Giao diện

- Trang "Đề thi" chia hai cột: **cây thư mục** bên trái; bên phải là đường dẫn (breadcrumb), các thư mục con và đề của thư mục đang chọn.
- Thư mục đang chọn nằm trên URL (`/exams?folder=12`), để quay lại, tải lại hay gửi link vẫn đúng chỗ.
- Nút "Tạo đề" tạo vào thư mục đang mở. Mỗi đề và thư mục có menu: đổi tên (thư mục), chuyển tới (chọn bằng cây), xóa.
- Ô tìm kiếm tìm mọi thư mục, kết quả ghi đường dẫn thư mục của từng đề.
- Màn hình hẹp: cây thư mục thu vào nút "Thư mục" mở ngăn kéo.
- Chưa làm kéo thả: chuyển bằng menu đủ dùng, kéo thả thêm sau nếu cần.

## Phương án đã cân nhắc

- **Lớp học thật có danh sách học sinh**, kỳ thi giao cho lớp: giải quyết thêm việc ai được vào thi, nhưng là tính năng lớn (thành viên, mời vào lớp, đổi luồng vào thi bằng mã). Nhu cầu hiện tại là sắp xếp đề; có thể làm lớp học sau, độc lập với thư mục.
- **Nhãn (tag), một đề nhiều nhãn:** linh hoạt nhưng không cho cảm giác "đề nằm ở đâu" mà giáo viên quen từ thư mục trên máy tính; dễ thành bộ sưu tập nhãn lộn xộn.
- **Thư mục một cấp:** đơn giản hơn, nhưng giáo viên phải nhồi khối, lớp, học kỳ vào một tên (`10A1 - HK1 - Chương 2`).
- **Lưu đường dẫn đầy đủ (materialized path) hoặc dùng truy vấn đệ quy:** không cần, vì cây của một giáo viên nhỏ, tải hết một lần và dựng cây ở giao diện; service kiểm tra vòng lặp bằng cách đi ngược lên cha trong danh sách đã tải.
- **Cho phép đề không thuộc thư mục nào:** lại thành đống đề lẫn lộn ở gốc; bắt buộc chọn thư mục giữ mọi đề có chỗ.
- **Xóa thư mục kéo theo thư mục con và đề:** nhanh nhưng dễ mất cả cây vì bấm nhầm.

## Hệ quả

- (+) Đề được xếp theo khối, lớp, học kỳ; tìm đề không cần nhớ tên.
- (+) Chỉ đổi `examdesign` và giao diện; kỳ thi, giám sát không đổi.
- (−) Tạo đề thêm một bước chọn thư mục (mặc định là thư mục đang mở).
- (−) Thêm một bảng và kiểm tra cây (vòng lặp, số cấp, trùng tên) ở service.
- Chưa làm: thư mục cho ngân hàng câu hỏi, kéo thả, chia sẻ thư mục giữa giáo viên.
- Xem lại khi: cần lớp học có học sinh, cần thư mục cho câu hỏi, hoặc giáo viên cần sâu hơn 5 cấp.
