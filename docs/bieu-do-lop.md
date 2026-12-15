# Biểu đồ lớp

Tài liệu gồm biểu đồ lớp thực thể pha thiết kế của toàn hệ thống và biểu đồ lớp pha phân tích của từng modul. Các modul là sáu use case chi tiết trong [use-case.md](use-case.md). Nguồn PlantUML nằm trong [`docs/images/`](images/) (`lop-thuc-the-thiet-ke.puml`, `lop-phan-tich-*.puml`); sửa xong render lại PNG.

## 1. Biểu đồ lớp thực thể pha thiết kế

![Biểu đồ lớp thực thể pha thiết kế: 14 thực thể chia theo bốn module identity, examdesign, examination, proctoring](images/lop-thuc-the-thiet-ke.png)

Biểu đồ lấy trực tiếp từ entity trong code (`src/main/java/vn/exampractice/<module>/internal/`), kiểu dữ liệu theo Java. Một số điểm khác với mẫu giáo trình:

- **Liên kết bằng ID.** Thực thể chính tham chiếu nhau bằng thuộc tính `xxxId : Long`, không giữ đối tượng (README 6.8, [ADR-0004](adr/0004-public-api-va-chieu-phu-thuoc.md)). Lớp giữ `xxxId` là lớp chứa (hình thoi ở phía nó), tên thuộc tính ghi trên đường nối.
- **Chỉ ba khối có danh sách đối tượng thật** (`@OneToMany`, composition): `Exam` chứa `ExamQuestion`, `ExamSession` chứa `SessionQuestion`, `Attempt` chứa `Answer`.
- **Một lớp người dùng.** `UserAccount` có thuộc tính `role` (`STUDENT`, `TEACHER`, `ADMIN`) thay vì lớp cha `Thanhvien` và các lớp con, vì ba vai trò có cùng thuộc tính.
- **Lớp trung gian cho quan hệ n-n**: `ExamQuestion` (đề – câu hỏi), `SessionParticipant` (kỳ thi – học sinh tham gia), `Attempt` (kỳ thi – học sinh làm bài, mỗi lần một bản ghi).
- **`SessionQuestion` là bản chụp** câu hỏi lúc mở kỳ thi ([ADR-0003](adr/0003-snapshot-de-khi-mo-ky-thi.md)); `sourceQuestionId` trỏ về câu gốc.
- **`ProctorPresence` không có `id` riêng**: khóa chính là `attemptId`, mỗi bài làm một dòng.
- **Không vẽ** các bảng kỹ thuật không mang nghiệp vụ: `RefreshToken`, `OtpCode` (identity), `JoinFailure` (examination); cột `version` (khóa lạc quan) cũng bỏ qua.

Kiểu enum: `Role`, `AccountStatus`, `QuestionType`, `SessionStatus`, `ResultVisibility`, `AttemptStatus`, `ProctorEventType`; giá trị và vòng đời xem [state-machines.md](state-machines.md).

## 2. Biểu đồ lớp pha phân tích

Mỗi giao diện là một lớp biên `GDXxx`; thành phần có tiền tố `in` (nhập), `out` (hiển thị), `sub` (nút, liên kết) hoặc kết hợp (`outsub`, `inout`). Phương thức xử lý dưới tầng giao diện được gán cho lớp thực thể theo quy tắc: output liên quan thực thể nào thì gán lớp đó; nếu không thì xét input.

Đường liền giữa hai lớp biên là luồng chuyển giao diện; mũi tên nét đứt từ lớp biên tới lớp thực thể là lớp biên gọi phương thức của thực thể đó. Quan hệ giữa các thực thể giữ như mục 1.

Lớp biên ứng với trang React trong `frontend/src/features/`:

| Lớp biên | Trang / hộp thoại |
|---|---|
| `GDDangNhap` | `auth/LoginPage` |
| `GDChinhHS` | `my-sessions/MySessionsPage` |
| `GDPhongCho` | `my-sessions/WaitingRoomPage` |
| `GDLamBai`, `GDKetQuaBaiLam` | `attempt/AttemptPage` (`TakeExam`, `AttemptResult`) |
| `GDChinhGV` | `shared/layouts/TeacherLayout` |
| `GDDanhSachKyThi`, `GDTaoKyThi`, `GDChiTietKyThi` | `sessions/SessionListPage`, `CreateSessionDialog`, `SessionDetailPage` |
| `GDGiamSat`, `GDNhatKyHocSinh` | `monitor/MonitorPage` (bảng học sinh, ngăn kéo nhật ký) |
| `GDNganHangCauHoi`, `GDSoanCauHoi`, `GDNhapHangLoat` | `questions/QuestionListPage`, `QuestionFormDialog`, `BulkImportDialog` |
| `GDDanhSachDe`, `GDTenThuMuc`, `GDTaoDe`, `GDSuaDe`, `GDChuyenThuMuc`, `GDXemTruocDe` | `exams/ExamListPage`, `FolderNameDialog`, `CreateExamDialog`, `ExamEditorPage`, `MoveDialog`, `ExamPreviewDialog` |
| `GDChinhQTV`, `GDQuanLyNguoiDung`, `GDDatLaiMatKhau` | `shared/layouts/AdminLayout`, `admin/AdminUsersPage`, `UserRowActions` |

### 2.1. Làm bài thi (Học sinh)

![Biểu đồ lớp phân tích Làm bài thi](images/lop-phan-tich-lam-bai-thi.png)

| Xử lý | Input | Output | Phương thức → lớp |
|---|---|---|---|
| Đăng nhập | tên đăng nhập, mật khẩu | `UserAccount` | `kiemTraDangNhap()` → `UserAccount` |
| Danh sách kỳ thi sắp tới | học sinh | danh sách `ExamSession` | `getKyThiCuaHS()` → `ExamSession` |
| Lịch sử điểm | học sinh | danh sách `Attempt` | `getLichSuDiem()` → `Attempt` |
| Tham gia bằng mã | mã tham gia, học sinh | `SessionParticipant` | `thamGiaKyThi()` → `SessionParticipant` |
| Thông tin phòng chờ | kỳ thi | `ExamSession` | `getKyThi()` → `ExamSession` |
| Bắt đầu làm bài | kỳ thi, học sinh | `Attempt` mới | `batDauLamBai()` → `Attempt` |
| Câu hỏi của bài làm | bài làm | danh sách `SessionQuestion` | `getCauHoiCuaBaiLam()` → `SessionQuestion` |
| Lưu đáp án | bài làm, câu, đáp án | `Answer` | `luuDapAn()` → `Answer` |
| Nộp bài | bài làm | `Attempt` đã chấm | `nopBai()` → `Attempt` |
| Xem kết quả | bài làm | `Attempt` kèm đáp án | `getKetQuaBaiLam()` → `Attempt` |

### 2.2. Quản lý kỳ thi (Giáo viên)

![Biểu đồ lớp phân tích Quản lý kỳ thi](images/lop-phan-tich-quan-ly-ky-thi.png)

| Xử lý | Input | Output | Phương thức → lớp |
|---|---|---|---|
| Danh sách kỳ thi | giáo viên, trạng thái lọc | danh sách `ExamSession` | `getKyThiCuaGV()` → `ExamSession` |
| Chọn đề khi tạo kỳ thi | giáo viên | danh sách `Exam` | `getDeCuaGV()` → `Exam` |
| Tạo kỳ thi | đề, giờ mở, giờ đóng, cài đặt | `ExamSession` (có mã tham gia) | `taoKyThi()` → `ExamSession` |
| Chi tiết kỳ thi | kỳ thi | `ExamSession` | `getKyThi()` → `ExamSession` |
| Sửa cài đặt | kỳ thi, cài đặt mới | `ExamSession` | `capNhatCaiDat()` → `ExamSession` |
| Mở sớm, kết thúc sớm, hủy | kỳ thi | `ExamSession` | `moKyThi()`, `dongKyThi()`, `huyKyThi()` → `ExamSession` |
| Khóa, mở cho vào thêm | kỳ thi | `ExamSession` | `khoaThamGia()`, `moThamGia()` → `ExamSession` |

### 2.3. Giám sát kỳ thi (Giáo viên)

![Biểu đồ lớp phân tích Giám sát kỳ thi](images/lop-phan-tich-giam-sat-ky-thi.png)

| Xử lý | Input | Output | Phương thức → lớp |
|---|---|---|---|
| Chọn kỳ thi | giáo viên | danh sách `ExamSession` | `getKyThiCuaGV()` → `ExamSession` |
| Thông tin kỳ thi | kỳ thi | `ExamSession` | `getKyThi()` → `ExamSession` |
| Tiến độ từng học sinh | kỳ thi | danh sách `Attempt` | `getBaiLamCuaKyThi()` → `Attempt` |
| Trạng thái kết nối, câu đang xem | kỳ thi | danh sách `ProctorPresence` | `getTrangThaiKetNoi()` → `ProctorPresence` |
| Nhật ký của một học sinh | bài làm | danh sách `ProctorEvent` | `getSuKienCuaBaiLam()` → `ProctorEvent` |
| Cộng thêm giờ | bài làm, số phút | `Attempt` (hạn chót mới) | `congGio()` → `Attempt` |
| Khóa bài | bài làm | `Attempt` đã khóa | `khoaBai()` → `Attempt` |

### 2.4. Quản lý câu hỏi và Nhập câu hỏi hàng loạt (Giáo viên)

![Biểu đồ lớp phân tích Quản lý câu hỏi](images/lop-phan-tich-quan-ly-cau-hoi.png)

| Xử lý | Input | Output | Phương thức → lớp |
|---|---|---|---|
| Tìm câu hỏi | giáo viên, từ khóa, loại | danh sách `Question` | `timCauHoi()` → `Question` |
| Mở câu để sửa | câu hỏi | `Question` | `getCauHoi()` → `Question` |
| Thêm, sửa, xóa | nội dung câu | `Question` | `themCauHoi()`, `suaCauHoi()`, `xoaCauHoi()` → `Question` |
| Tải hình | file ảnh | khóa ảnh gắn vào câu | `taiHinh()` → `Question` |
| Đánh dấu câu trùng | danh sách câu đã tách từ text | các câu trùng | `kiemTraTrung()` → `Question` |
| Nhập nhiều câu | danh sách câu | danh sách `Question` | `themNhieuCauHoi()` → `Question` |

### 2.5. Quản lý đề thi (Giáo viên)

![Biểu đồ lớp phân tích Quản lý đề thi](images/lop-phan-tich-quan-ly-de-thi.png)

| Xử lý | Input | Output | Phương thức → lớp |
|---|---|---|---|
| Cây thư mục | giáo viên | danh sách `ExamFolder` | `getCayThuMuc()` → `ExamFolder` |
| Thêm, đổi tên, xóa thư mục | thư mục, tên | `ExamFolder` | `themThuMuc()`, `doiTenThuMuc()`, `xoaThuMuc()` → `ExamFolder` |
| Tìm đề | giáo viên, thư mục, từ khóa | danh sách `Exam` | `timDe()` → `Exam` |
| Tạo đề | tiêu đề, thời lượng, thư mục | `Exam` | `taoDe()` → `Exam` |
| Mở đề, xem trước | đề | `Exam` kèm câu hỏi | `getDe()` → `Exam` |
| Sửa tiêu đề, thời lượng | đề, thông tin mới | `Exam` | `capNhatDe()` → `Exam` |
| Chọn, sắp thứ tự câu | đề, danh sách câu theo thứ tự | `Exam` | `capNhatCauHoiCuaDe()` → `Exam` (lớp nhỏ nhất chứa cả đề và danh sách `ExamQuestion`) |
| Tìm câu để thêm vào đề | từ khóa | danh sách `Question` | `timCauHoi()` → `Question` |
| Chuyển thư mục, xóa đề | đề, thư mục đích | `Exam` | `chuyenThuMuc()`, `xoaDe()` → `Exam` |

### 2.6. Quản lý người dùng và Duyệt giáo viên (Quản trị viên)

![Biểu đồ lớp phân tích Quản lý người dùng](images/lop-phan-tich-quan-ly-nguoi-dung.png)

Duyệt giáo viên dùng chung màn quản lý người dùng (lọc trạng thái "chờ duyệt"); số tài khoản chờ duyệt hiện trên menu.

| Xử lý | Input | Output | Phương thức → lớp |
|---|---|---|---|
| Số giáo viên chờ duyệt | không có | số lượng | `demChoDuyet()` → `UserAccount` |
| Tìm, lọc người dùng | từ khóa, vai trò, trạng thái | danh sách `UserAccount` | `timNguoiDung()` → `UserAccount` |
| Duyệt, từ chối giáo viên | tài khoản | `UserAccount` | `duyetGiaoVien()`, `tuChoiGiaoVien()` → `UserAccount` |
| Khóa, mở khóa | tài khoản | `UserAccount` | `khoaTaiKhoan()`, `moKhoaTaiKhoan()` → `UserAccount` |
| Đặt lại mật khẩu | tài khoản, mật khẩu mới | `UserAccount` | `datLaiMatKhau()` → `UserAccount` |
