# ADR-0037: Module lớp học, giao kỳ thi cho lớp

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-21
- **Liên quan:** [ADR-0002](0002-chia-bon-module.md) (thêm module thứ năm), [ADR-0004](0004-public-api-va-chieu-phu-thuoc.md) (chiều phụ thuộc), [ADR-0007](0007-flat-id-linking.md) (liên kết bằng ID), [ADR-0010](0010-tham-gia-bang-ma-ky-thi.md) (tham gia bằng mã, vẫn giữ), [ADR-0028](0028-thu-muc-de-thi.md) (thư mục đề, không liên quan tới lớp)

## Bối cảnh

Hiện ai có tài khoản và có mã là vào được kỳ thi. Giáo viên không quản lý được học sinh theo lớp, phải gửi mã cho từng lớp, và không biết ai lẽ ra phải thi mà vắng. ADR-0002 và ADR-0010 đã ghi "xem lại khi có module lớp học".

Ràng buộc:
- **Đề không được gắn với lớp.** Một đề dùng lại cho nhiều lớp, nhiều năm; giáo viên soạn đề mà không cần có lớp.
- Vẫn tổ chức thi được cho người ngoài lớp bằng mã, như hiện nay.
- Ứng dụng đã chạy production: kỳ thi cũ giữ nguyên cách hoạt động.

## Quyết định

### Lớp nối vào kỳ thi, không nối vào đề

Giáo viên soạn đề (`design_exam`), tạo kỳ thi từ đề (`exam_session`), rồi chọn ai được vào. Không thêm khái niệm "bài tập": bài về nhà là kỳ thi mở dài ngày, tắt giám sát ([ADR-0022](0022-che-do-giam-sat-cua-ky-thi.md)), cho làm nhiều lần ([ADR-0026](0026-cho-lam-bai-nhieu-lan.md)).

Thêm module `classroom` (tiền tố bảng `class_`). Phụ thuộc vẫn một chiều:

```
             ┌── examdesign ◀──┐
identity ◀───┤                 ├── examination ◀── proctoring
             └── classroom  ◀──┘
```

- `examdesign` và `classroom` **không biết nhau**; `classroom` không biết `examination`. Thêm rule vào `ModuleBoundaryTest`.
- `examination` hỏi lớp qua `ClassroomApi`: lớp có phải của giáo viên và còn hoạt động không, học sinh đang thuộc những lớp nào, danh sách học sinh của các lớp.
- `proctoring` không gọi `ClassroomApi`; người chưa vào thi lấy qua `ExaminationApi`.

### Lớp và thành viên

- `class_classroom`: giáo viên sở hữu, tên, mã lớp, có nhận thành viên mới không, `archived_at`. Mỗi lớp một giáo viên.
- Các lớp đang dùng của một giáo viên không trùng tên (không phân biệt hoa thường), để không chọn nhầm lớp khi giao kỳ thi. Lớp đã lưu trữ không tính, nên năm sau dùng lại tên cũ được. Kiểm tra ở service, không có ràng buộc trong database.
- `class_member`: lớp, học sinh, trạng thái `PENDING`, `ACTIVE` hoặc `REMOVED`, `UNIQUE (classroom_id, student_id)`.
- Học sinh xin vào lớp bằng **mã lớp** 8 ký tự, khác độ dài mã kỳ thi để không nhập nhầm. Giáo viên khóa nhận thành viên và đổi mã lớp được. Khác mã kỳ thi, mã lớp sống cả năm học và đổi mã không ảnh hưởng người đã vào, nên cho đổi.
- Giới hạn nhập sai theo luật của ADR-0010: sai 5 lần trong 15 phút thì chặn 15 phút, đếm riêng với mã kỳ thi (bảng `class_join_failure`). Phần tính thời gian chặn chuyển sang `shared` để dùng chung.
- Nhập đúng mã lớp thì vào trạng thái `PENDING`, **giáo viên duyệt mới thành thành viên**. Mã lớp sống cả năm và dễ bị chuyển tay, mà vào lớp là vào được mọi kỳ thi giao cho lớp, nên biết mã không đủ để vào. Mọi lớp đều phải duyệt, không có tùy chọn tắt. Người chờ duyệt không thấy, không vào được kỳ thi của lớp và không tính vào sĩ số hay danh sách vắng.
- Duyệt gửi danh sách ID học sinh (`POST /api/classrooms/{id}/members/approve`) chứ không phải "duyệt hết", để người vừa xin vào sau khi giáo viên tải trang không được duyệt theo.
- Học sinh tự hủy được yêu cầu đang chờ (`DELETE /api/classrooms/mine/{id}/request`, xóa hẳn dòng nên xin lại được), nhưng **không tự rời lớp đã vào**: danh sách vắng chốt theo thành viên lúc kỳ thi đóng, tự rời được thì trốn được việc bị tính vắng. Chuyển lớp thì giáo viên xóa.
- Học sinh bị từ chối hoặc bị xóa khỏi lớp chuyển `REMOVED`, **không tự vào lại bằng mã được**; giáo viên cho vào lại được. Nhập đúng mã lớp thì nhận `CLASS_MEMBER_REMOVED` (403), báo liên hệ giáo viên, để không bị dẫn vòng giữa mã kỳ thi và mã lớp.
- Xóa lớp là lưu trữ: không nhận thành viên và không giao kỳ thi mới; kỳ thi đã giao vẫn chạy bình thường với danh sách hiện có. Khôi phục được (`POST /api/classrooms/{id}/unarchive`), thành viên và mã lớp còn nguyên, lớp nhận thành viên lại ngay vì người nhập mã vẫn phải chờ duyệt.

### Cách vào kỳ thi

`exam_session.access_mode`, chọn lúc tạo và không đổi:

| Giá trị | Ai vào được |
|---|---|
| `CODE` (mặc định, mọi kỳ thi cũ) | Ai đăng nhập và có mã hoặc link, như ADR-0010 |
| `CLASS` | Chỉ học sinh đang thuộc một trong các lớp được giao |

- `exam_session_class` (`session_id`, `classroom_id`, tên lớp lúc giao): một kỳ thi giao được cho **nhiều lớp**, ít nhất một. Thêm, bớt lớp được khi kỳ thi `SCHEDULED` hoặc `OPEN`. Các lớp dùng chung giờ thi; lớp thi khác giờ thì tạo kỳ thi riêng.
- Kỳ thi được giao hiện trong "Kỳ thi của tôi" ngay cả khi học sinh chưa vào. Học sinh bấm vào thì vào phòng chờ, không cần mã (`POST /api/exam/my-sessions/{id}/join`).
- Kỳ thi `CLASS` vẫn có mã, làm **lối tắt** cho học sinh trong lớp (giáo viên chiếu mã hoặc gửi link), không phải quyền vào thi.
- Người ngoài lớp nhập đúng mã của kỳ thi `CLASS` đang nhận tham gia thì nhận `NOT_CLASS_MEMBER` (403): "Bạn chưa tham gia lớp học của kỳ thi này. Hãy dùng mã lớp để vào lớp trước, hoặc chờ giáo viên duyệt." Không tính là một lần sai. Response không có tên kỳ thi, tên lớp hay giáo viên. Giao diện kèm nút "Nhập mã lớp"; vào lớp xong thì quay lại kỳ thi, không phải gõ lại mã.
- Thứ tự kiểm tra khi nhập mã: đã tham gia thì cho vào; kỳ thi đã khóa tham gia hoặc kết thúc thì `INVALID_ACCESS_CODE` như ADR-0010; sau đó mới kiểm tra lớp. Gọi thẳng bằng ID kỳ thi mà không có quyền thì vẫn `SESSION_NOT_FOUND`.
- Khóa tham gia áp dụng cho cả hai cách; học sinh trong lớp bấm vào kỳ thi đang khóa thì nhận `SESSION_JOIN_CLOSED`.

### "Được giao" khác "đã tham gia"

`exam_participant` giữ nguyên nghĩa: có dòng là đã vào phòng chờ. **Không** tạo sẵn dòng cho cả lớp lúc giao; dòng được tạo khi học sinh vào.

Quyền kiểm tra **lúc vào**. Đã vào rồi thì không kiểm tra lại: học sinh bị xóa khỏi lớp, hoặc lớp bị bỏ khỏi kỳ thi, vẫn làm tiếp và giữ điểm. Ai chưa vào thì mất quyền.

### Danh sách đọc trực tiếp, chụp lúc đóng

- Khi kỳ thi chưa đóng, danh sách được giao là học sinh `ACTIVE` **hiện tại** của các lớp. Vào lớp sau khi giao vẫn thấy kỳ thi.
- Khi kỳ thi chuyển `CLOSED`, chụp danh sách vào `exam_session_roster` (`session_id`, `classroom_id`, `student_id`), trong cùng transaction với việc đóng, dù giáo viên hay job đóng. Từ đó chỉ đọc bản chụp, lớp đổi người không làm đổi kết quả cũ. Kỳ thi bị hủy thì không chụp.
- **Vắng thi** = có trong danh sách nhưng không có dòng `exam_participant`. Khi kỳ thi đang mở thì hiện là "Chưa vào"; đóng rồi mới gọi là vắng. Người vắng không có điểm và không tính vào điểm trung bình.
- Học sinh thuộc hai lớp cùng được giao vẫn chỉ một dòng tham gia, tính một người khi đếm sĩ số, và hiện khi lọc theo lớp nào trong hai lớp.
- Bảng điểm (`GET /api/exam/sessions/{id}/results`) xếp người chưa vào sau mọi người đã vào, lọc bằng `?status=NOT_JOINED` và `?classroomId=`; lọc theo lớp thì phần tóm tắt cũng chỉ tính lớp đó. Màn giám sát trả cả kỳ thi kèm danh sách lớp, giao diện tự lọc.

### Danh sách kỳ thi trong màn chi tiết lớp

Giao diện gọi hai API rồi ghép trên một màn hình, vì `classroom` không biết `examination`:

| Phần màn hình | API | Module |
|---|---|---|
| Thông tin lớp, thành viên | `GET /api/classrooms/{id}` | `classroom` |
| Bài thi, giáo viên xem | `GET /api/exam/sessions?classroomId={id}` | `examination` |
| Bài thi, học sinh xem | `GET /api/exam/my-sessions?classroomId={id}` | `examination` |

- `classroomId` là bộ lọc thêm vào hai danh sách sẵn có, vẫn phân trang. Thêm index `exam_session_class (classroom_id)`.
- **Giáo viên** chỉ thấy kỳ thi của mình; ID lớp của người khác cho danh sách rỗng, không cần hỏi `ClassroomApi`.
- **Học sinh** thấy kỳ thi chưa đóng khi đang thuộc lớp, hoặc khi đã tham gia; thấy kỳ thi đã đóng khi có trong bản chụp hoặc đã tham gia. Người vào lớp sau khi kỳ thi đóng không thấy kỳ thi đó và không bị tính là vắng. "Kỳ thi của tôi" không lọc lớp cũng theo luật này.
- Số "đã vào / sĩ số" ở mỗi dòng tính riêng cho lớp đang xem, đếm một lần cho cả trang.
- Hai phần tải độc lập: phần bài thi lỗi thì thông tin lớp vẫn hiện. Nút "Giao bài" trong lớp mở form tạo kỳ thi với lớp đã chọn sẵn.

## Phương án đã cân nhắc

- **Gắn lớp vào đề (`class_id` ở `design_exam`):** giao cho lớp khác phải chép đề, sửa một lỗi phải sửa nhiều bản; `examdesign` phải biết lớp học.
- **Cột `class_id` ở `exam_session`:** đơn giản hơn bảng nối, nhưng thi chung nhiều lớp phải tạo nhiều kỳ thi và ghép bảng điểm bằng tay.
- **Chép danh sách học sinh lúc giao:** đọc nhanh và không cần chụp lúc đóng, nhưng mỗi lần lớp đổi người thì `classroom` phải báo cho `examination`, ngược chiều phụ thuộc hoặc phải thêm event.
- **Luôn đọc danh sách hiện tại, không chụp:** ít bảng hơn, nhưng học sinh chuyển lớp thì danh sách vắng của kỳ thi cũ thay đổi theo.
- **Tạo sẵn `exam_participant` cho cả lớp:** dùng lại được truy vấn hiện có, nhưng không còn phân biệt được ai đã vào phòng chờ, và vẫn phải đồng bộ khi lớp đổi người.
- **Đặt lớp học trong `identity`:** `identity` phải ổn định vì mọi module phụ thuộc vào nó; lớp học là nghiệp vụ và sẽ còn thay đổi.
- **API chi tiết lớp trả kèm danh sách kỳ thi:** giao diện chỉ gọi một lần, nhưng `classroom` phải gọi `ExaminationApi`, tạo vòng phụ thuộc với `examination`.
- **Tầng gộp (BFF hoặc module Query) trên cùng cho màn chi tiết lớp:** không tạo vòng phụ thuộc, nhưng hai request song song đã đủ, chưa đáng thêm một module. Thêm được sau mà không đổi `classroom` và `examination`.
- **Báo `INVALID_ACCESS_CODE` cho người ngoài lớp:** không để lộ mã có thật, nhưng học sinh mới chuyển lớp tưởng mã sai hoặc hệ thống lỗi. Biết mã có thật cũng không vào được kỳ thi `CLASS`, nên lộ điều này chấp nhận được.
- **Kỳ thi vừa giao lớp vừa mở cho người có mã:** luật khó giải thích cho giáo viên. Học sinh ngoài lớp thì thêm vào lớp, hoặc tạo kỳ thi `CODE`.

## Hệ quả

- (+) Đề độc lập với lớp cả ở database lẫn code, có test kiến trúc canh.
- (+) Học sinh trong lớp không cần mã; giáo viên biết ai chưa vào, ai vắng.
- (+) Luồng làm bài, chấm điểm và kỳ thi cũ không đổi.
- (−) Thêm một module và năm bảng: `class_classroom`, `class_member`, `class_join_failure`, `exam_session_class`, `exam_session_roster`, cùng cột `access_mode`.
- (−) "Kỳ thi của tôi", bảng điểm và màn giám sát phải ghép thêm người được giao nhưng chưa vào; hiện các truy vấn này chỉ dựa vào `exam_participant`.
- (−) Màn giám sát hỏi danh sách lớp mỗi lần polling khi kỳ thi `CLASS` đang mở.
- (−) Màn chi tiết lớp phải gọi hai API.
- (−) Học sinh bị xóa khỏi lớp trước lúc đóng thì không có trong bản chụp: vẫn còn trong bảng điểm nếu đã vào thi, nhưng không hiện khi lọc theo lớp.
- Chưa làm: nhiều giáo viên một lớp, nhập danh sách từ file, thông báo khi được giao, sổ điểm tổng hợp của lớp, gia hạn riêng từng học sinh.
- Xem lại khi: cần giờ thi khác nhau theo lớp trong một kỳ thi, cần nhiều giáo viên cùng quản lý một lớp, hoặc cần giao cho từng học sinh.
