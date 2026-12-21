package vn.exampractice.examination.internal;

import java.util.List;

import jakarta.validation.Valid;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import vn.exampractice.shared.security.AuthenticatedUser;
import vn.exampractice.shared.web.PageResponse;

/**
 * Kỳ thi phía học sinh: nhập mã tham gia và phòng chờ. Chỉ STUDENT gọi được (giáo viên quản lý kỳ
 * thi qua ExamSessionController).
 */
@RestController
@RequestMapping("/api/exam")
@PreAuthorize("hasRole('STUDENT')")
class StudentSessionController {

    private final StudentSessionService studentSessionService;

    StudentSessionController(StudentSessionService studentSessionService) {
        this.studentSessionService = studentSessionService;
    }

    /**
     * Nhập mã để vào phòng chờ. Nhập lại mã của kỳ thi đã tham gia vẫn trả về kỳ thi đó. Sai quá 5 lần
     * trong 15 phút thì bị tạm chặn (429).
     */
    @PostMapping("/sessions/join")
    MySessionResponse join(@AuthenticationPrincipal AuthenticatedUser user,
                           @Valid @RequestBody JoinRequest request) {
        return studentSessionService.join(user.id(), request.accessCode());
    }

    /**
     * "Kỳ thi của tôi": các kỳ thi đã tham gia hoặc được giao qua lớp; {@code classroomId} lọc theo lớp (ADR-0037). {@code scope=UPCOMING} cho tab "Sắp tới" (mặc định giờ
     * bắt đầu sớm nhất trước), {@code scope=PAST} cho tab "Lịch sử điểm"; bỏ trống là mọi kỳ thi. Hai
     * trường hợp sau mặc định giờ bắt đầu muộn nhất trước.
     */
    @GetMapping("/my-sessions")
    PageResponse<MySessionResponse> mySessions(@AuthenticationPrincipal AuthenticatedUser user,
                                               @RequestParam(required = false) MySessionScope scope,
                                               @RequestParam(required = false) Long classroomId,
                                               @ParameterObject Pageable pageable) {
        return studentSessionService.mySessions(user.id(), scope, classroomId, pageable);
    }

    /** Vào phòng chờ của kỳ thi được giao qua lớp, không cần mã; đã vào rồi thì trả lại kỳ thi. */
    @PostMapping("/my-sessions/{id}/join")
    MySessionResponse joinAssigned(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return studentSessionService.joinAssigned(user.id(), id);
    }

    /**
     * Stream SSE của phòng chờ (ADR-0024): một sự kiện {@code exam_opened}, {@code exam_cancelled} hoặc
     * {@code exam_closed} khi kỳ thi rời trạng thái chờ mở, rồi đóng. Trong lúc chờ có dòng {@code : ping}
     * mỗi 25 giây.
     */
    @GetMapping(path = "/my-sessions/{id}/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    SseEmitter waitingRoomEvents(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return studentSessionService.waitingRoomEvents(user.id(), id);
    }

    /** Các lần làm của học sinh trong kỳ thi, lần đầu trước (ADR-0026). */
    @GetMapping("/my-sessions/{id}/attempts")
    List<AttemptListItem> myAttempts(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return studentSessionService.myAttempts(user.id(), id);
    }

    /** Phòng chờ: tải một lần, rồi chờ sự kiện ở {@code /my-sessions/{id}/events}. */
    @GetMapping("/my-sessions/{id}")
    MySessionResponse mySession(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return studentSessionService.mySession(user.id(), id);
    }
}
