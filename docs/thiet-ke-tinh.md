# Thiết kế tĩnh

Thiết kế tĩnh cho ba modul Làm bài thi, Quản lý kỳ thi và Giám sát kỳ thi. Đầu vào là biểu đồ lớp phân tích và biểu đồ lớp thực thể pha thiết kế trong [bieu-do-lop.md](bieu-do-lop.md). Mỗi modul gồm: thiết kế giao diện (wireframe draw.io), biểu đồ lớp thiết kế và bảng đối chiếu phương thức pha phân tích với phương thức trong code. Cuối tài liệu là biểu đồ gói.

Tên lớp và phương thức lấy đúng từ code. Nguồn:

- Wireframe: `docs/images/giao-dien/<số>_giao_dien_<modul>.drawio`, mỗi trang React là một tab trùng tên lớp trang trong biểu đồ lớp thiết kế. Mở bằng app.diagrams.net, draw.io desktop hoặc extension VS Code *Draw.io Integration*. Ảnh SVG trong tài liệu là bản xem trước dựng từ file `.drawio` bằng `python docs/tools/drawio_to_svg.py docs/images/giao-dien docs/images/giao-dien/*.drawio`; sửa `.drawio` xong thì chạy lại lệnh này (hoặc xuất PNG bằng draw.io desktop).
- Biểu đồ lớp thiết kế `docs/images/lop-thiet-ke-*.puml`, biểu đồ gói `docs/images/goi.puml` (PlantUML); sửa xong render lại PNG.

Giáo trình thiết kế 3 tầng JSP – DAO – thực thể; dự án dùng React + Spring Boot nên các tầng đổi như sau:

| Giáo trình | Dự án |
|---|---|
| Trang `xxx.jsp` | Trang hoặc hộp thoại React (`XxxPage.tsx`, `XxxDialog.tsx`), stereotype `<<page>>` |
| Trang xử lý `doXxx.jsp` | Không có: nút trên trang gọi API `POST`/`PUT` rồi hiển thị kết quả |
| Thuộc tính ẩn truyền giữa trang | State của trang hoặc tham số trên URL (`-session : MySession`) |
| `XxxDAO` kế thừa `DAO` | `XxxController` → `XxxService` → `XxxRepository extends JpaRepository<Xxx, Long>` |
| Gọi DAO của phần khác | Service gọi interface công khai của module khác (`ExamDesignApi`, `ExaminationApi`, `IdentityApi`), không gọi repository của module đó |

Quy ước wireframe: chữ trên giao diện tiếng Việt; cạnh mỗi thành phần có nhãn nghiêng xám `tenThuocTinh : Kieu` (`tableSession : Table`, `btnCreate : button`) khớp thuộc tính của lớp trang; thanh địa chỉ ghi route React.

Quy ước trong biểu đồ lớp thiết kế:
- Trang nối trang bằng đường liền (luồng chuyển trang); trang `..>` controller kèm endpoint; controller `..>` service `..>` repository `..>` thực thể; repository `--|>` `JpaRepository`.
- Repository chỉ vẽ các phương thức tự thêm (derived query, `@Query`); `findById`, `save` vẽ một lần ở `JpaRepository`.
- Service ghi dữ liệu có `@Transactional` (`join`, `start`, `submit`, `create`, `open`, `cancel`, các hàm `change...`).
- Thực thể chỉ ghi các thuộc tính liên quan modul; đầy đủ xem mục 1 của [bieu-do-lop.md](bieu-do-lop.md).
- Kiểu Java giữ như code: khóa `Long`, một số tham số kiểu nguyên thủy (`int`, `boolean`) nơi code dùng chúng. Controller trả DTO (`XxxResponse`), không trả thực thể.
- Tên phương thức service là tên trong code, khác tên pha phân tích (ví dụ `getSessionsByStudent()` ↔ `mySessions(...)`); bảng đối chiếu ở mỗi modul ghi rõ từng cặp.

## 1. Làm bài thi (Học sinh)

### 1.1. Thiết kế giao diện

File [`1_giao_dien_lam_bai_thi.drawio`](images/giao-dien/1_giao_dien_lam_bai_thi.drawio), mỗi trang một tab.

**`LoginPage`** (`/login`, dùng chung cho mọi actor)

![Wireframe LoginPage](images/giao-dien/1_giao_dien_lam_bai_thi_LoginPage.svg)

**`MySessionsPage`** (`/student`): ô nhập mã tham gia, tab Sắp tới và Lịch sử điểm

![Wireframe MySessionsPage](images/giao-dien/1_giao_dien_lam_bai_thi_MySessionsPage.svg)

**`WaitingRoomPage`** (`/student/sessions/:sessionId`): nút "Bắt đầu làm bài" tự hiện khi kỳ thi mở (nhận tin qua SSE)

![Wireframe WaitingRoomPage](images/giao-dien/1_giao_dien_lam_bai_thi_WaitingRoomPage.svg)

**`AttemptPage`** (`/student/attempts/:attemptId`): nửa trên là lúc đang làm bài (đồng hồ theo giờ server, lưới câu hỏi, đáp án tự lưu), nửa dưới là lúc bài đã kết thúc (điểm, đáp án, lời giải tùy cài đặt của kỳ thi)

![Wireframe AttemptPage](images/giao-dien/1_giao_dien_lam_bai_thi_AttemptPage.svg)

Luồng: `LoginPage` → `MySessionsPage` → (nhập mã hoặc chọn kỳ thi) `WaitingRoomPage` → `AttemptPage` (làm bài → nộp → kết quả → làm lại).

### 1.2. Biểu đồ lớp thiết kế

![Biểu đồ lớp thiết kế Làm bài thi](images/lop-thiet-ke-lam-bai-thi.png)

Hai lớp biên `TakeExamView` và `AttemptResultView` gộp thành một trang `AttemptPage`: cùng một đường dẫn `/student/attempts/{id}`, bài kết thúc thì trang đổi sang phần kết quả.

| Pha phân tích | Endpoint | Service |
|---|---|---|
| `UserAccount.checkLogin()` | `POST /api/auth/login` | `AuthService.login(request)` |
| `ExamSession.getSessionsByStudent()` | `GET /api/exam/my-sessions?scope=UPCOMING` | `StudentSessionService.mySessions(studentId, scope, pageable)` |
| `Attempt.getScoreHistoryByStudent()` | `GET /api/exam/my-sessions?scope=PAST` | `StudentSessionService.mySessions(studentId, scope, pageable)` |
| `SessionParticipant.joinSession()` | `POST /api/exam/sessions/join` | `StudentSessionService.join(studentId, rawCode)` |
| `ExamSession.getSession()` | `GET /api/exam/my-sessions/{id}`, `GET .../{id}/events` (SSE) | `StudentSessionService.mySession(...)`, `waitingRoomEvents(...)` |
| `Attempt.startAttempt()` | `POST /api/exam/sessions/{sessionId}/attempts` | `AttemptService.start(studentId, sessionId)` |
| `SessionQuestion.getQuestionsByAttempt()` | `GET /api/exam/attempts/{id}` | `AttemptService.get(studentId, attemptId)` (trả bài kèm câu hỏi) |
| `Answer.saveAnswer()` | `PUT /api/exam/attempts/{id}/answers/{questionId}` | `AttemptService.saveAnswer(studentId, attemptId, questionId, request)` |
| `Attempt.submitAttempt()` | `POST /api/exam/attempts/{id}/submit` | `AttemptService.submit(studentId, attemptId)` |
| `Attempt.getAttemptResult()` | `GET /api/exam/attempts/{id}` | `AttemptService.get(studentId, attemptId)` (bài đã kết thúc thì kèm điểm, đáp án theo cài đặt) |

Phương thức pha phân tích gán cho `SessionQuestion`, `Answer` hay `SessionParticipant` trong code nằm ở service của khối chứa nó (`AttemptService`, `StudentSessionService`), vì `Answer` chỉ được lưu qua `Attempt` và `SessionQuestion` chỉ được đọc qua kỳ thi.

## 2. Quản lý kỳ thi (Giáo viên)

### 2.1. Thiết kế giao diện

File [`2_giao_dien_quan_ly_ky_thi.drawio`](images/giao-dien/2_giao_dien_quan_ly_ky_thi.drawio), mỗi trang một tab.

**`TeacherLayout`** (`/teacher`): menu bên trái của giáo viên

![Wireframe TeacherLayout](images/giao-dien/2_giao_dien_quan_ly_ky_thi_TeacherLayout.svg)

**`SessionListPage`** (`/teacher/sessions`)

![Wireframe SessionListPage](images/giao-dien/2_giao_dien_quan_ly_ky_thi_SessionListPage.svg)

**`CreateSessionDialog`** (hộp thoại trên `SessionListPage`)

![Wireframe CreateSessionDialog](images/giao-dien/2_giao_dien_quan_ly_ky_thi_CreateSessionDialog.svg)

**`SessionDetailPage`** (`/teacher/sessions/:sessionId`, tab Tổng quan): mã và link tham gia, cài đặt sửa được, các nút mở sớm, kết thúc sớm, hủy, khóa cho vào

![Wireframe SessionDetailPage](images/giao-dien/2_giao_dien_quan_ly_ky_thi_SessionDetailPage.svg)

Luồng: `TeacherLayout` (menu Kỳ thi) → `SessionListPage` → `CreateSessionDialog` hoặc `SessionDetailPage`.

### 2.2. Biểu đồ lớp thiết kế

![Biểu đồ lớp thiết kế Quản lý kỳ thi](images/lop-thiet-ke-quan-ly-ky-thi.png)

| Pha phân tích | Endpoint | Service |
|---|---|---|
| `ExamSession.getSessionsByTeacher()` | `GET /api/exam/sessions` | `ExamSessionService.list(teacherId, status, keyword, pageable)` |
| `Exam.getExamsByTeacher()` | `GET /api/design/exams` | `ExamService.list(teacherId, folderId, keyword, pageable)` (module `examdesign`) |
| `ExamSession.createSession()` | `POST /api/exam/sessions` | `ExamSessionService.create(teacherId, request)`; kiểm tra đề qua `ExamDesignApi.getExamSummary` |
| `ExamSession.getSession()` | `GET /api/exam/sessions/{id}` | `ExamSessionService.get(teacherId, sessionId)` |
| `ExamSession.updateSettings()` | `PUT /api/exam/sessions/{id}/result-visibility`, `/max-attempts`, `/shuffle`, `/proctored` | `ExamSessionService.changeResultVisibility`, `changeMaxAttempts`, `changeShuffle`, `changeProctored` |
| `ExamSession.openSession()` | `POST /api/exam/sessions/{id}/open` | `ExamSessionService.open(teacherId, sessionId)`; chụp đề qua `ExamDesignApi.getExamSnapshot` |
| `ExamSession.closeSession()` | `POST /api/exam/sessions/{id}/close` | `ExamSessionService.close(teacherId, sessionId)` |
| `ExamSession.cancelSession()` | `POST /api/exam/sessions/{id}/cancel` | `ExamSessionService.cancel(teacherId, sessionId)` |
| `ExamSession.lockJoin()`, `unlockJoin()` | `POST /api/exam/sessions/{id}/lock-join`, `/unlock-join` | `ExamSessionService.lockJoin`, `unlockJoin` |

`updateSettings()` của pha phân tích tách thành bốn endpoint, mỗi cài đặt một endpoint, vì giao diện đổi từng cài đặt riêng lẻ và mỗi cài đặt có request, kiểm tra riêng (ví dụ số lần làm bài từ 1 tới giới hạn, hoặc 0 là không giới hạn). Đề thi thuộc module `examdesign`, nên `ExamSessionService` không đọc `ExamRepository` mà gọi `ExamDesignApi`.

## 3. Giám sát kỳ thi (Giáo viên)

### 3.1. Thiết kế giao diện

File [`3_giao_dien_giam_sat_ky_thi.drawio`](images/giao-dien/3_giao_dien_giam_sat_ky_thi.drawio), mỗi trang một tab.

**`SessionListPage`**: như mục 2, ở modul này chỉ dùng bảng kỳ thi và liên kết "Giám sát"

![Wireframe SessionListPage cho giám sát](images/giao-dien/3_giao_dien_giam_sat_ky_thi_SessionListPage.svg)

**`MonitorPage`** (`/teacher/sessions/:sessionId/monitor`): cảnh báo mất kết nối và vi phạm mới, bộ lọc, bảng học sinh

![Wireframe MonitorPage](images/giao-dien/3_giao_dien_giam_sat_ky_thi_MonitorPage.svg)

**`StudentPanel`** (ngăn kéo mở khi chọn một học sinh): sự kiện bất thường, cộng giờ, khóa bài

![Wireframe StudentPanel](images/giao-dien/3_giao_dien_giam_sat_ky_thi_StudentPanel.svg)

Luồng: `SessionListPage` (liên kết Giám sát) → `MonitorPage` → `StudentPanel`. Trang tự tải lại định kỳ (polling).

### 3.2. Biểu đồ lớp thiết kế

![Biểu đồ lớp thiết kế Giám sát kỳ thi](images/lop-thiet-ke-giam-sat-ky-thi.png)

| Pha phân tích | Endpoint | Service |
|---|---|---|
| `ExamSession.getSessionsByTeacher()` | `GET /api/exam/sessions` | như mục 2 |
| `ExamSession.getSession()`, `Attempt.getAttemptsBySession()`, `ProctorPresence.getPresenceBySession()` | `GET /api/proctor/sessions/{sessionId}` | `MonitorService.monitor(teacherId, sessionId)` gộp ba nguồn: bài làm qua `ExaminationApi.getSessionAttempts`, tên học sinh qua `IdentityApi.findUsers`, kết nối từ `ProctorPresenceRepository` |
| `ProctorEvent.getEventsByAttempt()` | `GET /api/proctor/sessions/{sessionId}/attempts/{attemptId}/events` | `MonitorService.events(teacherId, sessionId, attemptId, pageable)` |
| `Attempt.extendTime()` | `POST /api/proctor/attempts/{attemptId}/extend-time` | `AttemptControlService.extendTime(teacherId, attemptId, minutes)` → `ExaminationApi.extendTime` |
| `Attempt.lockAttempt()` | `POST /api/proctor/attempts/{attemptId}/lock` | `AttemptControlService.lock(teacherId, attemptId)` → `ExaminationApi.lock` |

Màn giám sát cần dữ liệu của ba module nên một endpoint trả cả màn hình (`MonitorResponse`) thay vì ba lần gọi. `Attempt` thuộc `examination`, nên `proctoring` đổi nó qua `ExaminationApi` (cài đặt `ExaminationApiImpl` dùng `AttemptRepository`), không gọi thẳng repository.

## 4. Biểu đồ gói

![Biểu đồ gói frontend và backend](images/goi.png)

Dự án chia gói **theo nghiệp vụ** thay vì theo tầng như mẫu giáo trình (`view`, `dao`, `model`):

- **Frontend** (`frontend/src`): mỗi cụm chức năng một thư mục trong `features/` chứa trang, hộp thoại và file `api.ts` gọi HTTP ([ADR-0020](adr/0020-giao-dien-react-chia-theo-cum.md)); `shared/` chứa layout theo vai trò và hàm gọi HTTP dùng chung.
- **Backend** (`vn.exampractice`): bốn module `identity`, `examdesign`, `examination`, `proctoring`. Mỗi module có interface công khai `XxxApi` cùng `dto/`, còn controller, service, repository, entity nằm phẳng trong `internal/` ([ADR-0004](adr/0004-public-api-va-chieu-phu-thuoc.md)).
- Phụ thuộc một chiều `identity` ◀ `examdesign` ◀ `examination` ◀ `proctoring`, chỉ qua `XxxApi`; mũi tên tam giác là `internal` cài đặt `XxxApi` của module mình.
