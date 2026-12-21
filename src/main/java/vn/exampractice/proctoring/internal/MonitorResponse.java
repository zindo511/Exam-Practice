package vn.exampractice.proctoring.internal;

import java.time.Instant;
import java.util.List;

import vn.exampractice.examination.dto.SessionAttempts;
import vn.exampractice.examination.dto.SessionState;

/**
 * Bảng giám sát của một kỳ thi. Không phân trang: giáo viên cần thấy cả lớp cùng lúc.
 *
 * @param proctored      kỳ thi có đang bật giám sát không. Vi phạm đã ghi trước khi tắt vẫn được trả về
 * @param totalQuestions số câu của đề; 0 khi kỳ thi chưa mở
 * @param serverTime     giờ server lúc trả response, để giao diện tính thời gian còn lại theo giờ server
 * @param students       theo thứ tự vào phòng chờ, rồi tới người được giao qua lớp mà chưa vào (ADR-0037)
 * @param classrooms     các lớp được giao, để lọc theo lớp ngay trên màn hình; rỗng nếu kỳ thi vào bằng mã
 */
record MonitorResponse(
        Long sessionId,
        String title,
        SessionState status,
        Instant startAt,
        Instant endAt,
        boolean proctored,
        int totalQuestions,
        Instant serverTime,
        List<MonitorRow> students,
        List<ClassGroup> classrooms) {

    /** Một lớp được giao và ID học sinh của lớp; học sinh thuộc hai lớp thì có ở cả hai. */
    record ClassGroup(Long id, String name, List<Long> studentIds) {
    }

    static MonitorResponse from(SessionAttempts session, Instant serverTime, List<MonitorRow> students) {
        return new MonitorResponse(session.sessionId(), session.title(), session.status(), session.startAt(),
                session.endAt(), session.proctored(), session.totalQuestions(), serverTime, students,
                session.classrooms().stream()
                        .map(c -> new ClassGroup(c.id(), c.name(), c.studentIds())).toList());
    }
}
