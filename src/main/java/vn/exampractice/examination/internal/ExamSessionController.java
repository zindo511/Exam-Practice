package vn.exampractice.examination.internal;

import java.net.URI;
import java.util.List;

import jakarta.validation.Valid;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.exampractice.shared.security.AuthenticatedUser;
import vn.exampractice.shared.web.PageResponse;

/**
 * Quản lý kỳ thi của giáo viên. Tiền tố {@code /api/exam/**} cho cả STUDENT và TEACHER
 * (SecurityConfig), nên controller này tự giới hạn TEACHER bằng {@code @PreAuthorize}; quyền theo dữ
 * liệu (chỉ kỳ thi của mình) do ExamSessionService kiểm tra.
 *
 * <p>Các thao tác đổi trạng thái là hành động, không phải CRUD, nên dùng {@code POST} với động từ đặt
 * sau tài nguyên (README 6.3).
 */
@RestController
@RequestMapping("/api/exam/sessions")
@PreAuthorize("hasRole('TEACHER')")
class ExamSessionController {

    private final ExamSessionService sessionService;
    private final SessionResultService resultService;

    ExamSessionController(ExamSessionService sessionService, SessionResultService resultService) {
        this.sessionService = sessionService;
        this.resultService = resultService;
    }

    /** 201 kèm header {@code Location} trỏ tới kỳ thi vừa tạo (README 6.4). */
    @PostMapping
    ResponseEntity<SessionResponse> create(@AuthenticationPrincipal AuthenticatedUser user,
                                           @Valid @RequestBody SessionRequest request) {
        SessionResponse created = sessionService.create(user.id(), request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(created);
    }

    /** Mặc định giờ bắt đầu muộn nhất trước; {@code ?status=} lọc theo trạng thái, {@code ?classroomId=} theo lớp. */
    @GetMapping
    PageResponse<SessionResponse> list(@AuthenticationPrincipal AuthenticatedUser user,
                                       @RequestParam(required = false) SessionStatus status,
                                       @RequestParam(required = false) String keyword,
                                       @RequestParam(required = false) Long classroomId,
                                       @ParameterObject Pageable pageable) {
        return sessionService.list(user.id(), status, keyword, classroomId, pageable);
    }

    @GetMapping("/{id}")
    SessionResponse get(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return sessionService.get(user.id(), id);
    }

    /** Mở kỳ thi và chụp snapshot đề; được mở sớm trước giờ bắt đầu. */
    @PostMapping("/{id}/open")
    SessionResponse open(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return sessionService.open(user.id(), id);
    }

    /** Kết thúc sớm kỳ thi đang mở. */
    @PostMapping("/{id}/close")
    SessionResponse close(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return sessionService.close(user.id(), id);
    }

    /** Hủy kỳ thi chưa mở. */
    @PostMapping("/{id}/cancel")
    SessionResponse cancel(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return sessionService.cancel(user.id(), id);
    }

    /** Đổi những gì học sinh được xem sau khi bài kết thúc, ví dụ công bố điểm sau khi kỳ thi đóng. */
    @PutMapping("/{id}/result-visibility")
    SessionResponse changeResultVisibility(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                           @Valid @RequestBody ResultVisibilityRequest request) {
        return sessionService.changeResultVisibility(user.id(), id, request.resultVisibility());
    }

    /** Bật hoặc tắt giám sát, kể cả khi học sinh đang làm bài (ADR-0022). */
    @PutMapping("/{id}/proctored")
    SessionResponse changeProctored(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                    @Valid @RequestBody ProctoredRequest request) {
        return sessionService.changeProctored(user.id(), id, request.proctored());
    }

    /** Đổi số lần mỗi học sinh được làm bài (ADR-0026); được đổi ở mọi trạng thái. */
    @PutMapping("/{id}/max-attempts")
    SessionResponse changeMaxAttempts(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                      @Valid @RequestBody MaxAttemptsRequest request) {
        return sessionService.changeMaxAttempts(user.id(), id, request.maxAttempts());
    }

    /** Thay danh sách lớp được giao; chỉ với kỳ thi giao cho lớp, chưa kết thúc (ADR-0037). */
    @PutMapping("/{id}/classrooms")
    SessionResponse changeClassrooms(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                     @Valid @RequestBody SessionClassroomsRequest request) {
        return sessionService.changeClassrooms(user.id(), id, request.classroomIds());
    }

    /** Bật hoặc tắt đảo câu hỏi và đảo lựa chọn câu trắc nghiệm; áp dụng cho các lượt làm bài bắt đầu sau đó. */
    @PutMapping("/{id}/shuffle")
    SessionResponse changeShuffle(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                  @Valid @RequestBody ShuffleRequest request) {
        return sessionService.changeShuffle(user.id(), id, request.shuffleQuestions(), request.shuffleOptions());
    }

    @PostMapping("/{id}/lock-join")
    SessionResponse lockJoin(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return sessionService.lockJoin(user.id(), id);
    }

    @PostMapping("/{id}/unlock-join")
    SessionResponse unlockJoin(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return sessionService.unlockJoin(user.id(), id);
    }

    /**
     * Bảng điểm: mọi học sinh đã tham gia (kể cả chưa làm bài) kèm điểm, và tóm tắt cả kỳ thi. Luôn xếp
     * điểm cao trước, chưa có điểm xuống cuối; {@code ?status=} lọc theo trạng thái, {@code NOT_STARTED}
     * là chưa làm bài.
     */
    @GetMapping("/{id}/results")
    SessionResultsResponse results(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                   @RequestParam(required = false) ResultFilter status,
                                   @RequestParam(required = false) Long classroomId,
                                   @ParameterObject Pageable pageable) {
        return resultService.results(user.id(), id, status, classroomId, pageable);
    }

    /**
     * Các lần làm trong kỳ thi (ADR-0026), theo học sinh rồi theo thứ tự lần làm. {@code ?studentId=} chỉ lấy
     * các lần của một học sinh, khi bấm vào dòng của học sinh đó trên bảng điểm.
     */
    @GetMapping("/{id}/attempts")
    List<AttemptListItem> attempts(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                   @RequestParam(required = false) Long studentId) {
        return resultService.attempts(user.id(), id, studentId);
    }

    /** Chi tiết một bài làm: từng câu học sinh chọn gì và đáp án đúng. */
    @GetMapping("/{id}/attempts/{attemptId}")
    TeacherAttemptResponse attempt(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                   @PathVariable Long attemptId) {
        return resultService.attempt(user.id(), id, attemptId);
    }
}
