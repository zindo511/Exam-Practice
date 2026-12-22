# Architecture Decision Records (ADR)

Mỗi file trong thư mục này ghi lại **một quyết định kỹ thuật quan trọng**: bối cảnh lúc quyết định, lựa chọn cuối cùng, các phương án đã cân nhắc và hệ quả.

README của dự án mô tả hệ thống **là gì** và **dùng thế nào**. Các ADR giải thích **vì sao** lại làm như vậy.

## Quy tắc

- Mỗi quyết định một file, đặt tên `NNNN-ten-ngan.md`, đánh số tăng dần.
- **Điều chỉnh nhỏ** một quyết định đã có (thu hẹp phạm vi, bỏ hoặc thêm một chi tiết): sửa thẳng ADR đó, cập nhật các mục Quyết định, Phương án đã cân nhắc, Hệ quả, và ghi `(cập nhật YYYY-MM-DD: ...)` cạnh dòng Ngày. Lịch sử thay đổi xem bằng `git log`.
- **Đổi hẳn hướng** một quyết định (chọn phương án khác hoàn toàn): viết ADR mới và đổi trạng thái ADR cũ thành *Bị thay thế bởi ADR-NNNN*, để giữ lại lý do của cả hai lần quyết định.
- Trạng thái: **Đề xuất** → **Đã chấp nhận** → (có thể) **Bị thay thế** hoặc **Bị hủy**.
- Viết ADR mới khi một quyết định ảnh hưởng nhiều module, khó đảo ngược, hoặc có thể bị hỏi lại "sao không làm cách khác?".
- Bắt đầu từ [mẫu](0000-template.md).

## Danh sách

| ADR | Quyết định | Trạng thái |
|---|---|---|
| [0001](0001-modular-monolith.md) | Modular monolith, không dùng Spring Modulith | Đã chấp nhận |
| [0002](0002-chia-bon-module.md) | Chia 4 module: identity, examdesign, examination, proctoring | Đã chấp nhận |
| [0003](0003-snapshot-de-khi-mo-ky-thi.md) | Chụp snapshot đề khi mở kỳ thi | Đã chấp nhận |
| [0004](0004-public-api-va-chieu-phu-thuoc.md) | Giao tiếp qua Public Api, phụ thuộc một chiều | Đã chấp nhận |
| [0005](0005-ep-ranh-gioi-module.md) | Ép ranh giới bằng package-private và ArchUnit | Đã chấp nhận |
| [0006](0006-flyway-va-du-lieu-theo-module.md) | Flyway, dữ liệu thuộc về từng module | Đã chấp nhận |
| [0007](0007-flat-id-linking.md) | Flat ID Linking, điều kiện dùng `@OneToMany` | Đã chấp nhận |
| [0008](0008-khong-lombok-mapstruct.md) | Không Lombok/MapStruct, entity không setter | Đã chấp nhận |
| [0009](0009-dinh-dang-response-api.md) | Response API: DTO trực tiếp, `PageResponse`, ProblemDetail + `ErrorCode` | Đã chấp nhận |
| [0010](0010-tham-gia-bang-ma-ky-thi.md) | Tham gia kỳ thi bằng mã | Đã chấp nhận |
| [0011](0011-giam-sat-hoi-qua-examination-api.md) | Giám sát hỏi trạng thái qua `ExaminationApi`, polling trước, chưa dùng event | Đã chấp nhận |
| [0012](0012-mat-ket-noi-khong-tu-dong-xu-ly.md) | Mất kết nối không tự động xử lý | Đã chấp nhận |
| [0013](0013-xu-ly-het-gio-lam-bai.md) | Xử lý hết giờ: entity chặn, job tự chốt bài, optimistic locking | Đã chấp nhận |
| [0014](0014-chi-dung-postgresql-test-bang-testcontainers.md) | Chỉ dùng PostgreSQL, test bằng Testcontainers | Đã chấp nhận |
| [0015](0015-lay-nguoi-dang-nhap-qua-authentication-principal.md) | Lấy người đang đăng nhập qua `@AuthenticationPrincipal`, service nhận ID qua tham số | Đã chấp nhận |
| [0016](0016-moi-cau-mot-diem-quy-ve-thang-10.md) | Mỗi câu 1 điểm, điểm bài quy về thang điểm của kỳ thi | Bị thay thế một phần bởi ADR-0034 |
| [0017](0017-thu-lai-khi-xung-dot-optimistic-locking.md) | Thử lại khi xung đột optimistic locking trên bài làm | Đã chấp nhận |
| [0018](0018-cong-gio-vuot-gio-dong-ky-thi.md) | Cộng giờ được vượt giờ đóng kỳ thi, kỳ thi chờ bài cuối cùng hết giờ | Đã chấp nhận |
| [0019](0019-mvp-khong-co-heartbeat.md) | MVP không có heartbeat, không phát hiện mất kết nối | Đã chấp nhận |
| [0020](0020-giao-dien-react-chia-theo-cum.md) | Giao diện React trong cùng repo, code chia theo cụm chức năng | Đã chấp nhận |
| [0021](0021-cong-thuc-toan-latex-katex.md) | Công thức toán viết bằng LaTeX trong text, hiển thị bằng KaTeX | Đã chấp nhận |
| [0022](0022-che-do-giam-sat-cua-ky-thi.md) | Kỳ thi có chế độ giám sát bật, tắt được bất cứ lúc nào | Đã chấp nhận |
| [0023](0023-anh-cau-hoi-luu-tren-o-dia.md) | Ảnh câu hỏi lưu thành file trên ổ đĩa, đọc qua đường dẫn không cần đăng nhập | Đã chấp nhận |
| [0024](0024-sse-cho-phong-cho.md) | Phòng chờ nhận tin kỳ thi mở qua SSE thay cho polling | Đã chấp nhận |
| [0025](0025-cau-hoi-tra-loi-ngan.md) | Câu hỏi trả lời ngắn, chấm tự động bằng so khớp đã chuẩn hóa | Đã chấp nhận |
| [0026](0026-cho-lam-bai-nhieu-lan.md) | Cho làm bài nhiều lần trong một kỳ thi, điểm tính là lần cao nhất | Đã chấp nhận |
| [0027](0027-sua-dap-an-va-huy-cau-trong-ky-thi.md) | Sửa đáp án và hủy câu trong kỳ thi đã mở, chấm lại từ đáp án đã lưu | Đã chấp nhận |
| [0028](0028-thu-muc-de-thi.md) | Xếp đề thi vào thư mục lồng nhau của từng giáo viên | Đã chấp nhận |
| [0029](0029-refresh-token-trong-cookie.md) | Access token 15 phút, refresh token xoay vòng trong cookie httpOnly | Đã chấp nhận |
| [0030](0030-vai-tro-quan-tri-admin.md) | Vai trò quản trị ADMIN, duyệt tài khoản giáo viên | Đề xuất |
| [0031](0031-heartbeat-phat-hien-mat-ket-noi.md) | Heartbeat HTTP phát hiện mất kết nối và câu học sinh đang xem | Đã chấp nhận |
| [0032](0032-lien-ket-email-va-quen-mat-khau-bang-otp.md) | Liên kết email và quên mật khẩu bằng mã OTP gửi qua SMTP | Đã chấp nhận |
| [0033](0033-trac-nghiem-nhieu-dap-an.md) | Câu trắc nghiệm nhiều đáp án đúng, chấm đúng hết mới có điểm | Đã chấp nhận |
| [0034](0034-cau-dung-sai-va-trong-so-cau.md) | Câu trắc nghiệm đúng sai chấm từng phần, trọng số điểm cho từng câu trong đề | Đã chấp nhận |
| [0035](0035-phan-loai-cau-hoi-va-boc-cau-tu-dong.md) | Phân loại câu hỏi theo môn, chuyên đề, mức độ Biết/Hiểu/Vận dụng và bốc câu tự động theo ma trận khi soạn đề | Đề xuất |
| [0036](0036-hinh-trong-lua-chon.md) | Hình trong từng lựa chọn và từng ý của câu đúng sai; chữ lựa chọn được để trống khi có hình; đảo đáp án đảo cả hình | Đề xuất |
| [0037](0037-lop-hoc-va-giao-ky-thi-cho-lop.md) | Module `classroom`, giao kỳ thi cho lớp; đề độc lập với lớp, danh sách chụp lúc đóng kỳ thi | Đã chấp nhận |
| [0038](0038-module-thong-bao-theo-su-kien.md) | Module `notification` nghe event của classroom và examination; thông báo trong ứng dụng qua SSE, email có thử lại | Đã chấp nhận |
