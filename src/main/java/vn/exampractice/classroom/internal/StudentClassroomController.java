package vn.exampractice.classroom.internal;

import java.util.List;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.exampractice.shared.security.AuthenticatedUser;

/** Lớp học phía học sinh: vào lớp bằng mã, xem lớp của mình. Chỉ STUDENT gọi được. */
@RestController
@RequestMapping("/api/classrooms")
@PreAuthorize("hasRole('STUDENT')")
class StudentClassroomController {

    private final StudentClassroomService studentClassroomService;

    StudentClassroomController(StudentClassroomService studentClassroomService) {
        this.studentClassroomService = studentClassroomService;
    }

    /**
     * Xin vào lớp bằng mã lớp, chờ giáo viên duyệt ({@code pending = true}); đã trong lớp hoặc đang chờ thì trả lại
     * lớp đó. Sai 5 lần trong 15 phút thì bị tạm chặn (429).
     */
    @PostMapping("/join")
    MyClassroomResponse join(@AuthenticationPrincipal AuthenticatedUser user,
                             @Valid @RequestBody JoinClassroomRequest request) {
        return studentClassroomService.join(user.id(), request.joinCode());
    }

    /** Các lớp đang tham gia, kể cả lớp đang chờ duyệt. */
    @GetMapping("/mine")
    List<MyClassroomResponse> list(@AuthenticationPrincipal AuthenticatedUser user) {
        return studentClassroomService.list(user.id());
    }

    @GetMapping("/mine/{id}")
    MyClassroomResponse get(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return studentClassroomService.get(user.id(), id);
    }

    /** Hủy yêu cầu vào lớp đang chờ duyệt; đã vào lớp thì chỉ giáo viên xóa được. */
    @DeleteMapping("/mine/{id}/request")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cancelRequest(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        studentClassroomService.cancelRequest(user.id(), id);
    }
}
