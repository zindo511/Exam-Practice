package vn.exampractice.examdesign.internal;

import java.util.List;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.exampractice.shared.security.AuthenticatedUser;

/**
 * Cây môn › chuyên đề của ngân hàng câu hỏi (ADR-0035). Chỉ TEACHER gọi được (tiền tố {@code /api/design/**}).
 * Tạo trả 201 không kèm {@code Location}, vì không có API xem riêng một môn hay chuyên đề: cả cây đọc một lần.
 */
@RestController
@RequestMapping("/api/design")
class SubjectController {

    private final SubjectService subjectService;

    SubjectController(SubjectService subjectService) {
        this.subjectService = subjectService;
    }

    /** Mọi môn kèm chuyên đề; mỗi giáo viên chỉ vài chục chuyên đề nên không phân trang. */
    @GetMapping("/subjects")
    List<SubjectResponse> list(@AuthenticationPrincipal AuthenticatedUser user) {
        return subjectService.list(user.id());
    }

    @PostMapping("/subjects")
    @ResponseStatus(HttpStatus.CREATED)
    SubjectResponse createSubject(@AuthenticationPrincipal AuthenticatedUser user,
                                  @Valid @RequestBody NameRequest request) {
        return subjectService.createSubject(user.id(), request);
    }

    @PutMapping("/subjects/{id}")
    SubjectResponse renameSubject(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                  @Valid @RequestBody NameRequest request) {
        return subjectService.renameSubject(user.id(), id, request);
    }

    /** Chỉ xóa được môn không còn chuyên đề. */
    @DeleteMapping("/subjects/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteSubject(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        subjectService.deleteSubject(user.id(), id);
    }

    @PostMapping("/subjects/{id}/topics")
    @ResponseStatus(HttpStatus.CREATED)
    TopicResponse createTopic(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                              @Valid @RequestBody NameRequest request) {
        return subjectService.createTopic(user.id(), id, request);
    }

    @PutMapping("/topics/{id}")
    TopicResponse renameTopic(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                              @Valid @RequestBody NameRequest request) {
        return subjectService.renameTopic(user.id(), id, request);
    }

    /** Chỉ xóa được chuyên đề không còn câu hỏi. */
    @DeleteMapping("/topics/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteTopic(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        subjectService.deleteTopic(user.id(), id);
    }
}
