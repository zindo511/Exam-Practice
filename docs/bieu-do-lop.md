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

Mỗi giao diện là một lớp biên `XxxView`; thành phần có tiền tố `in` (nhập), `out` (hiển thị), `sub` (nút, liên kết) hoặc kết hợp (`outsub`, `inout`). Tên lớp, thuộc tính và phương thức viết tiếng Anh; nhãn hiển thị (tên gói, chữ trên giao diện) vẫn tiếng Việt. Phương thức xử lý dưới tầng giao diện được gán cho lớp thực thể theo quy tắc: output liên quan thực thể nào thì gán lớp đó; nếu không thì xét input (chỉ liên quan một thực thể thì gán lớp đó, nhiều thực thể thì gán lớp nhỏ nhất chứa được nhiều tham số vào nhất). Mỗi modul trình bày phân tích theo từng giao diện trước, rồi đến biểu đồ. Tên phương thức theo mẫu động từ + đối tượng + `By` + điều kiện (`get`, `add`, `update`, `delete`, `search`, `check`...).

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

Phân tích theo từng giao diện của kịch bản:

1. **Bước 1, giao diện đăng nhập** → đề xuất lớp `LoginView`, cần: ô nhập tên đăng nhập `inUsername`, ô nhập mật khẩu `inPassword`, nút đăng nhập `subLogin`.
   - Để kiểm tra đăng nhập cần: input: tên đăng nhập, mật khẩu; output: `UserAccount`; đề xuất `checkLogin()` gán `UserAccount`.
2. **Bước 2, giao diện chính học sinh (Kỳ thi của tôi)** → đề xuất lớp `StudentHomeView`, cần: ô nhập mã `inAccessCode`, nút tham gia `subJoin`, bảng kỳ thi sắp tới click được `outsubUpcomingSessionList`, bảng lịch sử điểm `outScoreHistoryList`.
   - Để có danh sách kỳ thi sắp tới cần: input: học sinh; output: danh sách `ExamSession`; đề xuất `getSessionsByStudent()` gán `ExamSession`.
   - Để có lịch sử điểm cần: input: học sinh; output: danh sách `Attempt`; đề xuất `getScoreHistoryByStudent()` gán `Attempt`.
   - Để tham gia bằng mã cần: input: mã tham gia, học sinh; output: `SessionParticipant`; đề xuất `joinSession()` gán `SessionParticipant`.
3. **Bước 3, giao diện phòng chờ** → đề xuất lớp `WaitingRoomView`, cần: thông tin kỳ thi `outSessionInfo`, trạng thái kỳ thi `outSessionStatus`, nút bắt đầu `subStartAttempt`.
   - Để có thông tin kỳ thi cần: input: kỳ thi; output: `ExamSession`; đề xuất `getSession()` gán `ExamSession`.
   - Để bắt đầu làm bài cần: input: kỳ thi, học sinh; output: `Attempt` mới; đề xuất `startAttempt()` gán `Attempt`.
4. **Bước 4, giao diện làm bài** → đề xuất lớp `TakeExamView`, cần: đồng hồ `outTimer`, danh sách câu click được `outsubQuestionList`, nội dung câu `outQuestionContent`, ô trả lời `inAnswer`, nút nộp bài `subSubmit`.
   - Để có câu hỏi của bài làm cần: input: bài làm; output: danh sách `SessionQuestion`; đề xuất `getQuestionsByAttempt()` gán `SessionQuestion`.
   - Để lưu đáp án cần: input: bài làm, câu, đáp án; output: `Answer`; đề xuất `saveAnswer()` gán `Answer`.
   - Để nộp bài cần: input: bài làm; output: `Attempt` đã chấm; đề xuất `submitAttempt()` gán `Attempt`.
5. **Bước 5, giao diện kết quả bài làm** → đề xuất lớp `AttemptResultView`, cần: điểm `outScore`, bảng đáp án `outAnswerList`, nút làm lại `subRetake`, nút quay lại `subBack`.
   - Để có kết quả cần: input: bài làm; output: `Attempt` kèm đáp án; đề xuất `getAttemptResult()` gán `Attempt`.

![Biểu đồ lớp phân tích Làm bài thi](images/lop-phan-tich-lam-bai-thi.png)

### 2.2. Quản lý kỳ thi (Giáo viên)

Phân tích theo từng giao diện của kịch bản:

1. **Bước 1, giao diện đăng nhập** → lớp `LoginView` như mục 2.1, phương thức `checkLogin()` gán `UserAccount`.
2. **Bước 2, giao diện chính giáo viên** → đề xuất lớp `TeacherHomeView`, cần: liên kết ngân hàng câu hỏi `subQuestionBank`, đề thi `subExams`, kỳ thi `subSessions`. Không cần xử lý dưới tầng giao diện.
3. **Bước 3, giao diện danh sách kỳ thi** → đề xuất lớp `SessionListView`, cần: ô chọn trạng thái `inStatus`, bảng kỳ thi click được `outsubSessionList`, nút tạo kỳ thi `subCreateSession`.
   - Để có danh sách kỳ thi cần: input: giáo viên, trạng thái lọc; output: danh sách `ExamSession`; đề xuất `getSessionsByTeacher()` gán `ExamSession`.
4. **Bước 4, giao diện tạo kỳ thi** → đề xuất lớp `CreateSessionView`, cần: ô chọn đề có sẵn danh sách `inoutExamList`, các ô nhập `inTitle`, `inStartAt`, `inEndAt`, `inMaxScore`, `inResultVisibility`, `inMaxAttempts`, `inShuffleQuestions`, `inShuffleOptions`, `inProctored`, nút tạo `subCreate`.
   - Để có danh sách đề cần: input: giáo viên; output: danh sách `Exam`; đề xuất `getExamsByTeacher()` gán `Exam`.
   - Để tạo kỳ thi cần: input: đề, giờ mở, giờ đóng, cài đặt; output: `ExamSession` có mã tham gia; đề xuất `createSession()` gán `ExamSession`.
5. **Bước 5, giao diện chi tiết kỳ thi** → đề xuất lớp `SessionDetailView`, cần: thông tin kỳ thi `outSessionInfo`, mã tham gia `outAccessCode`, nút sao chép link `subCopyJoinLink`, các cài đặt sửa được `inoutResultVisibility`, `inoutMaxAttempts`, `inoutShuffle`, `inoutProctored`, các nút `subOpenEarly`, `subCloseEarly`, `subCancel`, `subToggleJoin`.
   - Để có chi tiết kỳ thi cần: input: kỳ thi; output: `ExamSession`; đề xuất `getSession()` gán `ExamSession`.
   - Để sửa cài đặt cần: input: kỳ thi, cài đặt mới; output: `ExamSession`; đề xuất `updateSettings()` gán `ExamSession`.
   - Để mở sớm, kết thúc sớm, hủy cần: input: kỳ thi; output: `ExamSession` ở trạng thái mới; đề xuất `openSession()`, `closeSession()`, `cancelSession()` gán `ExamSession`.
   - Để khóa, mở cho vào thêm cần: input: kỳ thi; output: `ExamSession`; đề xuất `lockJoin()`, `unlockJoin()` gán `ExamSession`.

![Biểu đồ lớp phân tích Quản lý kỳ thi](images/lop-phan-tich-quan-ly-ky-thi.png)

### 2.3. Giám sát kỳ thi (Giáo viên)

Phân tích theo từng giao diện của kịch bản:

1. **Bước 1–2, giao diện đăng nhập và giao diện chính giáo viên** → lớp `LoginView`, `TeacherHomeView` như mục 2.2.
2. **Bước 3, giao diện danh sách kỳ thi** → đề xuất lớp `SessionListView`, cần: ô chọn trạng thái `inStatus`, bảng kỳ thi click được `outsubSessionList`.
   - Để có danh sách kỳ thi cần: input: giáo viên; output: danh sách `ExamSession`; đề xuất `getSessionsByTeacher()` gán `ExamSession`.
3. **Bước 4, giao diện giám sát** → đề xuất lớp `MonitorView`, cần: thông tin kỳ thi `outSessionInfo`, cảnh báo `outWarning`, ô lọc trạng thái `inStatusFilter`, bảng học sinh click được `outsubStudentList`.
   - Để có thông tin kỳ thi cần: input: kỳ thi; output: `ExamSession`; đề xuất `getSession()` gán `ExamSession`.
   - Để có tiến độ từng học sinh cần: input: kỳ thi; output: danh sách `Attempt`; đề xuất `getAttemptsBySession()` gán `Attempt`.
   - Để có trạng thái kết nối và câu đang xem cần: input: kỳ thi; output: danh sách `ProctorPresence`; đề xuất `getPresenceBySession()` gán `ProctorPresence`.
4. **Bước 5, giao diện nhật ký một học sinh** → đề xuất lớp `StudentLogView`, cần: thông tin bài làm `outAttemptInfo`, bảng sự kiện `outEventList`, ô số phút `inExtraMinutes`, nút cộng giờ `subExtendTime`, nút khóa bài `subLockAttempt`.
   - Để có nhật ký cần: input: bài làm; output: danh sách `ProctorEvent`; đề xuất `getEventsByAttempt()` gán `ProctorEvent`.
   - Để cộng thêm giờ cần: input: bài làm, số phút; output: `Attempt` có hạn chót mới; đề xuất `extendTime()` gán `Attempt`.
   - Để khóa bài cần: input: bài làm; output: `Attempt` đã khóa; đề xuất `lockAttempt()` gán `Attempt`.

![Biểu đồ lớp phân tích Giám sát kỳ thi](images/lop-phan-tich-giam-sat-ky-thi.png)

### 2.4. Quản lý câu hỏi và Nhập câu hỏi hàng loạt (Giáo viên)

Phân tích theo từng giao diện của kịch bản:

1. **Bước 1–2, giao diện đăng nhập và giao diện chính giáo viên** → lớp `LoginView`, `TeacherHomeView` như mục 2.2.
2. **Bước 3, giao diện ngân hàng câu hỏi** → đề xuất lớp `QuestionBankView`, cần: ô từ khóa `inKeyword`, ô chọn loại `inType`, nút tìm `subSearch`, bảng câu hỏi click được `outsubQuestionList`, các nút `subAdd`, `subBulkImport`, `subEdit`, `subDelete`.
   - Để tìm câu hỏi cần: input: giáo viên, từ khóa, loại; output: danh sách `Question`; đề xuất `searchQuestions()` gán `Question`.
   - Để xóa câu cần: input: câu hỏi; output: `Question` đã xóa; đề xuất `deleteQuestion()` gán `Question`.
3. **Bước 4, giao diện soạn câu hỏi** → đề xuất lớp `QuestionFormView`, cần: các ô nhập `inType`, `inContent`, `inOptionList`, `inCorrectOption`, `inAcceptedAnswerList`, `inImage`, `inExplanation`, nút lưu `subSave`.
   - Để mở câu cần sửa cần: input: câu hỏi; output: `Question`; đề xuất `getQuestion()` gán `Question`.
   - Để tải hình cần: input: file ảnh; output: khóa ảnh gắn vào câu; đề xuất `uploadImage()` gán `Question`.
   - Để lưu cần: input: nội dung câu; output: `Question`; đề xuất `addQuestion()`, `updateQuestion()` gán `Question`.
4. **Bước 5, giao diện nhập hàng loạt** → đề xuất lớp `BulkImportView`, cần: ô dán text `inText`, nút xem trước `subPreview`, bảng câu đã tách `outPreviewList`, nút nhập `subImport`.
   - Để đánh dấu câu trùng cần: input: danh sách câu đã tách; output: các câu trùng; đề xuất `checkDuplicates()` gán `Question`.
   - Để nhập nhiều câu cần: input: danh sách câu; output: danh sách `Question`; đề xuất `addQuestions()` gán `Question`.

![Biểu đồ lớp phân tích Quản lý câu hỏi](images/lop-phan-tich-quan-ly-cau-hoi.png)

### 2.5. Quản lý đề thi (Giáo viên)

Phân tích theo từng giao diện của kịch bản:

1. **Bước 1–2, giao diện đăng nhập và giao diện chính giáo viên** → lớp `LoginView`, `TeacherHomeView` như mục 2.2.
2. **Bước 3, giao diện danh sách đề** → đề xuất lớp `ExamListView`, cần: cây thư mục click được `outsubFolderTree`, các nút thư mục `subAddFolder`, `subRenameFolder`, `subDeleteFolder`, ô từ khóa `inKeyword`, nút tìm `subSearch`, bảng đề click được `outsubExamList`, các nút `subCreateExam`, `subPreview`, `subMoveFolder`, `subDeleteExam`.
   - Để có cây thư mục cần: input: giáo viên; output: danh sách `ExamFolder`; đề xuất `getFolderTree()` gán `ExamFolder`.
   - Để tìm đề cần: input: giáo viên, thư mục, từ khóa; output: danh sách `Exam`; đề xuất `searchExams()` gán `Exam`.
   - Để xóa đề cần: input: đề; output: `Exam` đã xóa; đề xuất `deleteExam()` gán `Exam`.
3. **Bước 4, giao diện đặt tên thư mục** → đề xuất lớp `FolderNameView`, cần: ô tên `inFolderName`, nút lưu `subSave`.
   - Để thêm, đổi tên, xóa thư mục cần: input: thư mục, tên; output: `ExamFolder`; đề xuất `addFolder()`, `renameFolder()`, `deleteFolder()` gán `ExamFolder`.
4. **Bước 5, giao diện tạo đề** → đề xuất lớp `CreateExamView`, cần: ô tiêu đề `inTitle`, ô thời lượng `inDuration`, ô chọn thư mục có sẵn danh sách `inoutFolderList`, nút tạo `subCreate`.
   - Để tạo đề cần: input: tiêu đề, thời lượng, thư mục; output: `Exam`; đề xuất `addExam()` gán `Exam`.
5. **Bước 6, giao diện soạn đề** → đề xuất lớp `ExamEditorView`, cần: ô tiêu đề `inTitle`, ô thời lượng `inDuration`, bảng câu trong đề click được `outsubExamQuestionList`, nút `subMoveUpDown`, `subRemoveQuestion`, ô tìm câu `inQuestionKeyword`, bảng ngân hàng click được `outsubQuestionBankList`, nút lưu `subSave`.
   - Để mở đề cần: input: đề; output: `Exam` kèm câu hỏi; đề xuất `getExam()` gán `Exam`.
   - Để tìm câu thêm vào đề cần: input: từ khóa; output: danh sách `Question`; đề xuất `searchQuestions()` gán `Question`.
   - Để sửa tiêu đề, thời lượng cần: input: đề, thông tin mới; output: `Exam`; đề xuất `updateExam()` gán `Exam`.
   - Để lưu câu và thứ tự câu cần: input: đề, danh sách câu theo thứ tự; output: `Exam`; đề xuất `updateExamQuestions()` gán `Exam` (lớp nhỏ nhất chứa cả đề và danh sách `ExamQuestion`).
6. **Bước 7, giao diện chuyển thư mục** → đề xuất lớp `MoveFolderView`, cần: ô chọn thư mục có sẵn danh sách `inoutFolderList`, nút chuyển `subMove`.
   - Để chuyển đề cần: input: đề, thư mục đích; output: `Exam`; đề xuất `moveExamToFolder()` gán `Exam`.
7. **Bước 8, giao diện xem trước đề** → đề xuất lớp `ExamPreviewView`, cần: thông tin đề `outExamInfo`, danh sách câu `outQuestionList`; dùng lại `getExam()` của `Exam`.

![Biểu đồ lớp phân tích Quản lý đề thi](images/lop-phan-tich-quan-ly-de-thi.png)

### 2.6. Quản lý người dùng và Duyệt giáo viên (Quản trị viên)

Duyệt giáo viên dùng chung màn quản lý người dùng (lọc trạng thái "chờ duyệt"); số tài khoản chờ duyệt hiện trên menu.

Phân tích theo từng giao diện của kịch bản:

1. **Bước 1, giao diện đăng nhập** → lớp `LoginView` như mục 2.1.
2. **Bước 2, giao diện chính quản trị viên** → đề xuất lớp `AdminHomeView`, cần: liên kết `subOverview`, `subUsers`, `subExams`, `subSessions`, số chờ duyệt `outPendingCount`.
   - Để có số giáo viên chờ duyệt cần: input: không có; output: số lượng tài khoản `UserAccount` chờ duyệt; đề xuất `countPendingTeachers()` gán `UserAccount`.
3. **Bước 3, giao diện quản lý người dùng** → đề xuất lớp `UserManagementView`, cần: ô từ khóa `inKeyword`, ô chọn vai trò `inRole`, ô chọn trạng thái `inStatus`, nút tìm `subSearch`, bảng người dùng click được `outsubUserList`, các nút `subApprove`, `subReject`, `subLock`, `subUnlock`, `subResetPassword`.
   - Để tìm, lọc người dùng cần: input: từ khóa, vai trò, trạng thái; output: danh sách `UserAccount`; đề xuất `searchUsers()` gán `UserAccount`.
   - Để duyệt, từ chối giáo viên cần: input: tài khoản; output: `UserAccount`; đề xuất `approveTeacher()`, `rejectTeacher()` gán `UserAccount`.
   - Để khóa, mở khóa cần: input: tài khoản; output: `UserAccount`; đề xuất `lockAccount()`, `unlockAccount()` gán `UserAccount`.
4. **Bước 4, giao diện đặt lại mật khẩu** → đề xuất lớp `ResetPasswordView`, cần: tên người dùng `outUserName`, ô mật khẩu mới `inNewPassword`, nút lưu `subSave`.
   - Để đặt lại mật khẩu cần: input: tài khoản, mật khẩu mới; output: `UserAccount`; đề xuất `resetPassword()` gán `UserAccount`.

![Biểu đồ lớp phân tích Quản lý người dùng](images/lop-phan-tich-quan-ly-nguoi-dung.png)
