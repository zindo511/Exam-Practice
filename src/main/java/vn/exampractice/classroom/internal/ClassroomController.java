package vn.exampractice.classroom.internal;

import java.net.URI;
import java.util.List;

import jakarta.validation.Valid;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.exampractice.shared.security.AuthenticatedUser;
import vn.exampractice.shared.web.PageResponse;

/**
 * Giáo viên quản lý lớp học và thành viên (ADR-0037). Chỉ TEACHER gọi được; học sinh dùng
 * {@link StudentClassroomController}.
 */
@RestController
@RequestMapping("/api/classrooms")
@PreAuthorize("hasRole('TEACHER')")
class ClassroomController {

    private final ClassroomService classroomService;

    ClassroomController(ClassroomService classroomService) {
        this.classroomService = classroomService;
    }

    /** Các lớp của giáo viên; {@code archived=true} để xem lớp đã lưu trữ. Số lớp ít nên không phân trang. */
    @GetMapping
    List<ClassroomResponse> list(@AuthenticationPrincipal AuthenticatedUser user,
                                 @RequestParam(defaultValue = "false") boolean archived) {
        return classroomService.list(user.id(), archived);
    }

    @GetMapping("/{id}")
    ClassroomResponse get(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return classroomService.get(user.id(), id);
    }

    @PostMapping
    ResponseEntity<ClassroomResponse> create(@AuthenticationPrincipal AuthenticatedUser user,
                                             @Valid @RequestBody ClassroomRequest request) {
        ClassroomResponse created = classroomService.create(user.id(), request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(created);
    }

    /** Đổi tên lớp. */
    @PutMapping("/{id}")
    ClassroomResponse rename(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                             @Valid @RequestBody ClassroomRequest request) {
        return classroomService.rename(user.id(), id, request);
    }

    /** Ngừng nhận thành viên mới. */
    @PostMapping("/{id}/lock-join")
    ClassroomResponse lockJoin(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return classroomService.lockJoin(user.id(), id);
    }

    @PostMapping("/{id}/unlock-join")
    ClassroomResponse unlockJoin(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return classroomService.unlockJoin(user.id(), id);
    }

    /** Sinh mã lớp mới; mã cũ hết dùng được. */
    @PostMapping("/{id}/change-code")
    ClassroomResponse changeCode(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return classroomService.changeJoinCode(user.id(), id);
    }

    /** Xóa lớp là lưu trữ, không xóa dữ liệu; khôi phục bằng {@code /unarchive}. */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void archive(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        classroomService.archive(user.id(), id);
    }

    /** Đưa lớp lưu trữ về đang dùng; vẫn khóa nhận thành viên tới khi giáo viên mở lại. */
    @PostMapping("/{id}/unarchive")
    ClassroomResponse unarchive(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return classroomService.unarchive(user.id(), id);
    }

    /** Thành viên lớp; {@code status=PENDING} để xem người chờ duyệt, {@code REMOVED} để xem người bị từ chối hoặc đã xóa. */
    @GetMapping("/{id}/members")
    PageResponse<ClassMemberResponse> members(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                              @RequestParam(defaultValue = "ACTIVE") MemberStatus status,
                                              @ParameterObject Pageable pageable) {
        return classroomService.members(user.id(), id, status, pageable);
    }

    /** Từ chối người đang chờ duyệt, hoặc xóa thành viên khỏi lớp. */
    @DeleteMapping("/{id}/members/{studentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void removeMember(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                      @PathVariable Long studentId) {
        classroomService.removeMember(user.id(), id, studentId);
    }

    /** Cho một hoặc nhiều học sinh vào lớp: duyệt người đang chờ, hoặc nhận lại người đã xóa. */
    @PostMapping("/{id}/members/approve")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void approveMembers(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                        @Valid @RequestBody ApproveMembersRequest request) {
        classroomService.approveMembers(user.id(), id, request.studentIds());
    }
}
