# Biểu đồ lớp

Tài liệu gồm biểu đồ lớp thực thể pha thiết kế của toàn hệ thống và biểu đồ lớp pha phân tích của từng modul. Các modul là sáu use case chi tiết trong [use-case.md](use-case.md). Nguồn PlantUML nằm trong [`docs/images/`](images/) (`lop-thuc-the-thiet-ke.puml`, `lop-phan-tich-*.puml`); sửa xong render lại PNG.

## 1. Biểu đồ lớp thực thể pha thiết kế

![Biểu đồ lớp thực thể pha thiết kế: 14 thực thể chia theo bốn module identity, examdesign, examination, proctoring](images/lop-thuc-the-thiet-ke.png)

Biểu đồ lấy trực tiếp từ entity trong code (`src/main/java/vn/exampractice/<module>/internal/`), tên lớp và thuộc tính tiếng Anh như code. Một số điểm khác với mẫu giáo trình:

- **Liên kết bằng ID.** Thực thể chính tham chiếu nhau bằng thuộc tính `xxxId : Long`, không giữ đối tượng (README 6.8, [ADR-0004](adr/0004-public-api-va-chieu-phu-thuoc.md)). Lớp giữ `xxxId` là lớp chứa (hình thoi ở phía nó), tên thuộc tính ghi trên đường nối.
- **Chỉ ba khối có danh sách đối tượng thật** (`@OneToMany`, composition): `Exam` chứa `ExamQuestion`, `ExamSession` chứa `SessionQuestion`, `Attempt` chứa `Answer`.
- **Một lớp người dùng.** `UserAccount` có thuộc tính `role` (`STUDENT`, `TEACHER`, `ADMIN`) thay vì lớp cha `Thanhvien` và các lớp con, vì ba vai trò có cùng thuộc tính.
- **Lớp trung gian cho quan hệ n-n**: `ExamQuestion` (đề – câu hỏi), `SessionParticipant` (kỳ thi – học sinh tham gia), `Attempt` (kỳ thi – học sinh làm bài, mỗi lần một bản ghi).
- **`SessionQuestion` là bản chụp** câu hỏi lúc mở kỳ thi ([ADR-0003](adr/0003-snapshot-de-khi-mo-ky-thi.md)); `sourceQuestionId` trỏ về câu gốc.
- **`ProctorPresence` không có `id` riêng**: khóa chính là `attemptId`, mỗi bài làm một dòng.
- **Kiểu dữ liệu giữ như code**: khóa là `Long` (không phải `Integer`), vài cột bắt buộc dùng kiểu nguyên thủy (`int`, `boolean`), thời điểm là `Instant`.
- **Không vẽ** các bảng kỹ thuật không mang nghiệp vụ: `RefreshToken`, `OtpCode` (identity), `JoinFailure` (examination); cột `version` (khóa lạc quan) cũng bỏ qua.

Kiểu enum: `Role`, `AccountStatus`, `QuestionType`, `SessionStatus`, `ResultVisibility`, `AttemptStatus`, `ProctorEventType`; giá trị và vòng đời xem [state-machines.md](state-machines.md).


## 2. Biểu đồ lớp pha phân tích

Mỗi giao diện là một lớp biên `XxxView`; thành phần có tiền tố `in` (nhập), `out` (hiển thị), `sub` (nút, liên kết) hoặc kết hợp (`outsub`, `inout`). Tên lớp, thuộc tính và phương thức viết tiếng Anh; nhãn hiển thị (tên gói, chữ trên giao diện) vẫn tiếng Việt. Phương thức xử lý dưới tầng giao diện được gán cho lớp thực thể theo quy tắc: output liên quan thực thể nào thì gán lớp đó; nếu không thì xét input. Tên phương thức theo mẫu động từ + đối tượng + `By` + điều kiện (`get`, `add`, `update`, `delete`, `search`, `check`...).

Đường liền giữa hai lớp biên là luồng chuyển giao diện; mũi tên nét đứt từ lớp biên tới lớp thực thể là lớp biên gọi phương thức của thực thể đó. Quan hệ giữa các thực thể giữ như mục 1.

Lớp biên ứng với trang React trong `frontend/src/features/` (dùng ở pha thiết kế):

| Lớp biên | Trang / hộp thoại |
|---|---|
| `LoginView` | `auth/LoginPage` |
| `StudentHomeView` | `my-sessions/MySessionsPage` |
| `WaitingRoomView` | `my-sessions/WaitingRoomPage` |
| `TakeExamView`, `AttemptResultView` | `attempt/AttemptPage` (`TakeExam`, `AttemptResult`) |
| `TeacherHomeView` | `shared/layouts/TeacherLayout` |
| `SessionListView`, `CreateSessionView`, `SessionDetailView` | `sessions/SessionListPage`, `CreateSessionDialog`, `SessionDetailPage` |
| `MonitorView`, `StudentLogView` | `monitor/MonitorPage` (bảng học sinh, ngăn kéo nhật ký) |
| `QuestionBankView`, `QuestionFormView`, `BulkImportView` | `questions/QuestionListPage`, `QuestionFormDialog`, `BulkImportDialog` |
| `ExamListView`, `FolderNameView`, `CreateExamView`, `ExamEditorView`, `MoveFolderView`, `ExamPreviewView` | `exams/ExamListPage`, `FolderNameDialog`, `CreateExamDialog`, `ExamEditorPage`, `MoveDialog`, `ExamPreviewDialog` |
| `AdminHomeView`, `UserManagementView`, `ResetPasswordView` | `shared/layouts/AdminLayout`, `admin/AdminUsersPage`, `UserRowActions` |

### 2.1. Làm bài thi (Học sinh)

![Biểu đồ lớp phân tích Làm bài thi](images/lop-phan-tich-lam-bai-thi.png)

| Xử lý | Input | Output | Phương thức → lớp |
|---|---|---|---|
| Đăng nhập | tên đăng nhập, mật khẩu | `UserAccount` | `checkLogin()` → `UserAccount` |
| Danh sách kỳ thi sắp tới | học sinh | danh sách `ExamSession` | `getSessionsByStudent()` → `ExamSession` |
| Lịch sử điểm | học sinh | danh sách `Attempt` | `getScoreHistoryByStudent()` → `Attempt` |
| Tham gia bằng mã | mã tham gia, học sinh | `SessionParticipant` | `joinSession()` → `SessionParticipant` |
| Thông tin phòng chờ | kỳ thi | `ExamSession` | `getSession()` → `ExamSession` |
| Bắt đầu làm bài | kỳ thi, học sinh | `Attempt` mới | `startAttempt()` → `Attempt` |
| Câu hỏi của bài làm | bài làm | danh sách `SessionQuestion` | `getQuestionsByAttempt()` → `SessionQuestion` |
| Lưu đáp án | bài làm, câu, đáp án | `Answer` | `saveAnswer()` → `Answer` |
| Nộp bài | bài làm | `Attempt` đã chấm | `submitAttempt()` → `Attempt` |
| Xem kết quả | bài làm | `Attempt` kèm đáp án | `getAttemptResult()` → `Attempt` |

### 2.2. Quản lý kỳ thi (Giáo viên)

![Biểu đồ lớp phân tích Quản lý kỳ thi](images/lop-phan-tich-quan-ly-ky-thi.png)

| Xử lý | Input | Output | Phương thức → lớp |
|---|---|---|---|
| Danh sách kỳ thi | giáo viên, trạng thái lọc | danh sách `ExamSession` | `getSessionsByTeacher()` → `ExamSession` |
| Chọn đề khi tạo kỳ thi | giáo viên | danh sách `Exam` | `getExamsByTeacher()` → `Exam` |
| Tạo kỳ thi | đề, giờ mở, giờ đóng, cài đặt | `ExamSession` (có mã tham gia) | `createSession()` → `ExamSession` |
| Chi tiết kỳ thi | kỳ thi | `ExamSession` | `getSession()` → `ExamSession` |
| Sửa cài đặt | kỳ thi, cài đặt mới | `ExamSession` | `updateSettings()` → `ExamSession` |
| Mở sớm, kết thúc sớm, hủy | kỳ thi | `ExamSession` | `openSession()`, `closeSession()`, `cancelSession()` → `ExamSession` |
| Khóa, mở cho vào thêm | kỳ thi | `ExamSession` | `lockJoin()`, `unlockJoin()` → `ExamSession` |

### 2.3. Giám sát kỳ thi (Giáo viên)

![Biểu đồ lớp phân tích Giám sát kỳ thi](images/lop-phan-tich-giam-sat-ky-thi.png)

| Xử lý | Input | Output | Phương thức → lớp |
|---|---|---|---|
| Chọn kỳ thi | giáo viên | danh sách `ExamSession` | `getSessionsByTeacher()` → `ExamSession` |
| Thông tin kỳ thi | kỳ thi | `ExamSession` | `getSession()` → `ExamSession` |
| Tiến độ từng học sinh | kỳ thi | danh sách `Attempt` | `getAttemptsBySession()` → `Attempt` |
| Trạng thái kết nối, câu đang xem | kỳ thi | danh sách `ProctorPresence` | `getPresenceBySession()` → `ProctorPresence` |
| Nhật ký của một học sinh | bài làm | danh sách `ProctorEvent` | `getEventsByAttempt()` → `ProctorEvent` |
| Cộng thêm giờ | bài làm, số phút | `Attempt` (hạn chót mới) | `extendTime()` → `Attempt` |
| Khóa bài | bài làm | `Attempt` đã khóa | `lockAttempt()` → `Attempt` |

### 2.4. Quản lý câu hỏi và Nhập câu hỏi hàng loạt (Giáo viên)

![Biểu đồ lớp phân tích Quản lý câu hỏi](images/lop-phan-tich-quan-ly-cau-hoi.png)

| Xử lý | Input | Output | Phương thức → lớp |
|---|---|---|---|
| Tìm câu hỏi | giáo viên, từ khóa, loại | danh sách `Question` | `searchQuestions()` → `Question` |
| Mở câu để sửa | câu hỏi | `Question` | `getQuestion()` → `Question` |
| Thêm, sửa, xóa | nội dung câu | `Question` | `addQuestion()`, `updateQuestion()`, `deleteQuestion()` → `Question` |
| Tải hình | file ảnh | khóa ảnh gắn vào câu | `uploadImage()` → `Question` |
| Đánh dấu câu trùng | danh sách câu đã tách từ text | các câu trùng | `checkDuplicates()` → `Question` |
| Nhập nhiều câu | danh sách câu | danh sách `Question` | `addQuestions()` → `Question` |

### 2.5. Quản lý đề thi (Giáo viên)

![Biểu đồ lớp phân tích Quản lý đề thi](images/lop-phan-tich-quan-ly-de-thi.png)

| Xử lý | Input | Output | Phương thức → lớp |
|---|---|---|---|
| Cây thư mục | giáo viên | danh sách `ExamFolder` | `getFolderTree()` → `ExamFolder` |
| Thêm, đổi tên, xóa thư mục | thư mục, tên | `ExamFolder` | `addFolder()`, `renameFolder()`, `deleteFolder()` → `ExamFolder` |
| Tìm đề | giáo viên, thư mục, từ khóa | danh sách `Exam` | `searchExams()` → `Exam` |
| Tạo đề | tiêu đề, thời lượng, thư mục | `Exam` | `addExam()` → `Exam` |
| Mở đề, xem trước | đề | `Exam` kèm câu hỏi | `getExam()` → `Exam` |
| Sửa tiêu đề, thời lượng | đề, thông tin mới | `Exam` | `updateExam()` → `Exam` |
| Chọn, sắp thứ tự câu | đề, danh sách câu theo thứ tự | `Exam` | `updateExamQuestions()` → `Exam` (lớp nhỏ nhất chứa cả đề và danh sách `ExamQuestion`) |
| Tìm câu để thêm vào đề | từ khóa | danh sách `Question` | `searchQuestions()` → `Question` |
| Chuyển thư mục, xóa đề | đề, thư mục đích | `Exam` | `moveExamToFolder()`, `deleteExam()` → `Exam` |

### 2.6. Quản lý người dùng và Duyệt giáo viên (Quản trị viên)

![Biểu đồ lớp phân tích Quản lý người dùng](images/lop-phan-tich-quan-ly-nguoi-dung.png)

Duyệt giáo viên dùng chung màn quản lý người dùng (lọc trạng thái "chờ duyệt"); số tài khoản chờ duyệt hiện trên menu.

| Xử lý | Input | Output | Phương thức → lớp |
|---|---|---|---|
| Số giáo viên chờ duyệt | không có | số lượng | `countPendingTeachers()` → `UserAccount` |
| Tìm, lọc người dùng | từ khóa, vai trò, trạng thái | danh sách `UserAccount` | `searchUsers()` → `UserAccount` |
| Duyệt, từ chối giáo viên | tài khoản | `UserAccount` | `approveTeacher()`, `rejectTeacher()` → `UserAccount` |
| Khóa, mở khóa | tài khoản | `UserAccount` | `lockAccount()`, `unlockAccount()` → `UserAccount` |
| Đặt lại mật khẩu | tài khoản, mật khẩu mới | `UserAccount` | `resetPassword()` → `UserAccount` |
