# Quy ước giao diện

Áp dụng cho `frontend/src`. Mục tiêu: mọi màn dùng chung một bảng màu, thang chữ, khoảng cách và cùng các mảnh giao diện, để giao diện đồng bộ và sửa một chỗ là mọi màn đổi theo.

## 1. Token

Nguồn duy nhất là [`tokens.ts`](../frontend/src/tokens.ts). Theme Ant Design ([`theme.ts`](../frontend/src/theme.ts)) đọc từ đây; biến CSS trong `:root` của [`global.css`](../frontend/src/global.css) phải khớp (test `tokens.test.ts` kiểm tra, kèm độ tương phản tối thiểu 4.5:1 cho các cặp màu chữ, bao gồm `--color-text-muted` trên nền nhạt và `--color-danger-text` trên `--color-danger-bg`).

Trong `*.module.css` **chỉ dùng biến**, không viết mã màu, cỡ chữ hay bo góc rời:

| Nhóm | Biến | Dùng cho |
|---|---|---|
| Màu chính | `--color-primary`, `-primary-hover`, `-primary-soft` (nền mục đang chọn), `-primary-subtle` (nền rê chuột, nền nhạt), `-primary-border`, `-focus-ring` | thao tác chính, mục đang chọn |
| Chữ | `--color-text`, `-text-secondary`, `-text-muted` (gợi ý, ghi chú phụ), `-text-on-primary` | |
| Nền, viền | `--color-bg-layout`, `-surface`, `-surface-subtle`, `-surface-muted`, `-border`, `-border-strong` (viền ô lựa chọn), `-border-control` (viền ô nhập), `-divider` | |
| Nguy hiểm | `--color-danger` (nền đặc, nút), `-danger-text`, `-danger-bg`, `-danger-border` | lỗi, câu sai, xóa, nộp bài |
| Cảnh báo | `--color-warning` (nền đặc có chữ trắng), `-warning-accent` (chỉ cho viền, vạch, chấm), `-warning-text`, `-warning-bg`, `-warning-bg-strong`, `-warning-border` | cần chú ý nhưng không phải lỗi: câu đánh dấu, rời màn hình, trùng lặp |
| Thành công | `--color-success`, `-success-text`, `-success-bg`, `-success-bg-strong`, `-success-border` | đúng, đã nộp, đáp án đúng |
| Kiểu & cỡ chữ | `--font-size-xs` 12, `-sm` 14, `-md` 15, `-lg` 17, `-xl` 20, `-2xl` 24, `-3xl` 28, `-display` 40; `--line-height-tight` 1.25, `--line-height-normal` 1.55; `--font-mono` | `display` cho số lớn (đồng hồ, điểm); `mono` cho mã kỳ thi, số đếm |
| Khoảng cách | `--space-1` 4, `-2` 8, `-3` 12, `-4` 16, `-5` 20, `-6` 24, `-8` 32, `-10` 40, `-12` 48, `-14` 56 | padding, margin, gap |
| Bo góc | `--radius-sm` 4, `-control` 6, `-card` 8, `-lg` 10, `-pill` 999 | `-sm` cho nhãn trạng thái, thẻ tag; `-pill` chỉ cho thanh tiến độ; `50%` cho hình tròn |
| Khác | `--shadow-sm`, `--shadow-hover`, `--shadow-overlay`, `--transition-fast` | thẻ tách nền bằng viền, không bằng bóng; `overlay` cho lớp nổi (menu, hộp thoại) |

**Ngoại lệ được phép**:
- Giá trị kích thước cố định của một phần tử (chiều rộng ô, chiều cao `1px`, `2px` của viền/hairline, độ dày vạch `3px`) viết thẳng `px` được, vì không thuộc thang nào.
- `style={{…}}` trong JSX chỉ dùng cho giá trị tính lúc chạy (như `width` phần trăm của thanh tiến độ).

**Mốc màn hình** cho `@media` (CSS không dùng biến được trong `@media`): `480px` (điện thoại), `768px` (máy tính bảng, trùng `md` của Ant Design), `992px` (laptop nhỏ). Không dùng mốc khác.

**Phong cách**: giao diện công cụ làm việc, phẳng và tiết chế. Không dùng gradient, nền lưới chấm, hiệu ứng kính mờ (`backdrop-filter`), ánh sáng phát quang hay bóng màu; không nhấc thẻ khi rê chuột (`translateY`); không chữ in hoa giãn cách cho tiêu đề nhóm; không đặt icon trong ô vuông màu làm trang trí. Phân tầng bằng viền mảnh và nền xám nhạt.

## 2. Mảnh giao diện dùng chung (`shared/`)

| Thành phần | Khi nào dùng |
|---|---|
| `PageHeader` | Đầu mọi trang: tiêu đề h1, `subtitle`, `back` hoặc `breadcrumb`, `tags`, `extra` (nút), `children` (tab) |
| `QueryError` | Lỗi tải dữ liệu kèm nút "Thử lại" |
| `EmptyState` | Mọi chỗ trống. Kết quả tìm kiếm, lọc rỗng thì thêm `compact`. Không dùng `Empty` của Ant Design |
| `StatusView` | Trang trạng thái toàn màn hình (`404`, `info`, `warning`, `error`): bọc `CenteredPage`, hộp icon đồng bộ `EmptyState`, tiêu đề `<h1>`, phụ đề và nút điều hướng SPA (`useNavigate`). Dùng thay `Result` của Ant Design |
| `CenteredPage`, `FullPageSpin` | Khung căn giữa màn hình, đang tải cả trang |
| `surface.module.css` | `composes:` các lớp `card`, `cardInteractive`, `sectionTitle` (h2), `groupTitle`, `label`, `muted`, `linkButton`, `primaryLink`, `secondaryLink` (`min-height: 38px`), `modalScrollBody` |
| `cardTable` | Bảng chuyển thành thẻ trên màn hẹp |
| `useCreateFromUrl` | Trang có nút tạo mới đọc `?tao=1` để mở sẵn hộp thoại tạo mới (link từ màn bắt đầu), đọc xong bỏ tham số khỏi URL |

## 3. Quy tắc

- Tiêu đề: mỗi trang đúng một `h1` (qua `PageHeader` hoặc `StatusView`), khối trong trang là `h2`. Thang chữ: tiêu đề trang `--font-size-3xl` (28px, đậm 600), tiêu đề khối `--font-size-lg`, nhãn nhóm `--font-size-sm`. Số dùng `tabular-nums` (đã đặt trên `body`).
- Đang tải: `Skeleton` cho nội dung, `FullPageSpin` cho cả trang.
- Báo kết quả thao tác: `message.success('Đã …')`; lỗi khi thao tác: `message.error(error.message)`.
- Thao tác khó đảo ngược (xóa, hủy, nộp): `modal.confirm` có tiêu đề dạng câu hỏi, nút đồng ý `danger` ghi rõ hành động ("Xóa"), nút còn lại "Hủy" hoặc "Không".
- Không dùng `style={{…}}` trong JSX, trừ giá trị tính lúc chạy (như phần trăm của thanh tiến độ).
- Phần tử bấm được phải là `button` hoặc `a` (hay component Ant Design tương ứng), không gắn `onClick` vào `div`. Viền focus của phần tử tự dựng đã có sẵn trong `global.css`.
- Không truyền tải thông tin chỉ bằng màu: kèm chữ, icon hoặc vạch.
- Màu trạng thái kỳ thi (`SessionStatusTag` và nhãn ở trang học sinh): đang thi hoặc đang làm bài **xanh lá**, đã lên lịch **xanh dương nhạt** (`primary-soft`), đã kết thúc **xám**, đã hủy **đỏ**. Không đặt nhãn trạng thái ngay trên tiêu đề nói cùng một ý.
- `--font-size-xs` (12px) chỉ cho nhãn, thẻ, chú thích và gợi ý phụ. Thông tin người dùng cần đọc (giờ, trạng thái lưu, tiến độ, giải thích cài đặt) dùng ít nhất `--font-size-sm`.
- Khung học sinh: logo thẳng mép với nội dung; trang dùng khung rộng (`wide`) thì thanh trên cùng nới theo.
- Bảng danh sách có thao tác theo dòng: cột cuối là nút "⋯" (`Dropdown`) gom lối đi nhanh và thao tác khó đảo ngược (đặt cuối, `danger`, có `modal.confirm`), như `SessionRowActions`.
- Đồng hồ làm bài: dưới 5 phút nền cam, dưới 1 phút nền đỏ đặc kèm chữ "Sắp hết giờ".
- Màn làm bài: thao tác chính là "Câu tiếp" (nút xanh); "Nộp bài" trên header là nút viền, chỉ thành nút xanh khi đã trả lời hết. Câu cuối thay "Câu tiếp" bằng "Xem lại và nộp bài" (mở hộp nộp bài), không để nút mờ. Đề bài chữ thường `--font-size-lg`, tối đa khoảng 68 ký tự mỗi dòng. Số câu chỉ ghi "Câu 3", không kèm tổng số câu (tiến độ đã có ở "Đã làm x/y" trong danh sách câu). Dưới `768px`: header một hàng (đồng hồ, nút "Danh sách câu" mở ngăn kéo, Nộp bài), danh sách câu chỉ nằm trong ngăn kéo, tên bài và trạng thái lưu chỉ cho trình đọc màn hình, nút chuyển câu dính đáy màn hình. Câu trả lời ngắn hiện trạng thái lưu và số ký tự ngay dưới ô nhập.
- Bộ lọc của danh sách đặt cùng hàng với ô tìm: `Segmented` cho lựa chọn loại trừ nhau (loại câu, trạng thái), `Checkbox` cho điều kiện bật/tắt. Đổi bộ lọc thì về trang đầu; lọc ra rỗng thì dùng `EmptyState` `compact` ("Không có … khớp bộ lọc").
- Giáo viên mới (chưa có câu hỏi nào) thấy màn bắt đầu `GettingStarted` (`features/onboarding`) ở trang Kỳ thi và thay cho trạng thái trống của Ngân hàng câu hỏi: ba bước "Thêm câu hỏi → Tạo đề → Mở kỳ thi", mỗi bước một nút đi thẳng tới hộp thoại tạo mới (`?tao=1`).
