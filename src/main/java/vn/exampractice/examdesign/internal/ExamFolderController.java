package vn.exampractice.examdesign.internal;

import java.net.URI;
import java.util.List;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.exampractice.shared.security.AuthenticatedUser;

/**
 * Thư mục xếp đề của giáo viên (ADR-0028). Chỉ TEACHER gọi được (tiền tố {@code /api/design/**}).
 */
@RestController
@RequestMapping("/api/design/exam-folders")
class ExamFolderController {

    private final ExamFolderService folderService;

    ExamFolderController(ExamFolderService folderService) {
        this.folderService = folderService;
    }

    /** Danh sách phẳng mọi thư mục; cây ít khi quá vài chục thư mục nên không phân trang. */
    @GetMapping
    List<ExamFolderResponse> list(@AuthenticationPrincipal AuthenticatedUser user) {
        return folderService.list(user.id());
    }

    @GetMapping("/{id}")
    ExamFolderResponse get(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return folderService.get(user.id(), id);
    }

    @PostMapping
    ResponseEntity<ExamFolderResponse> create(@AuthenticationPrincipal AuthenticatedUser user,
                                              @Valid @RequestBody ExamFolderRequest request) {
        ExamFolderResponse created = folderService.create(user.id(), request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(created);
    }

    /** Đổi tên và thư mục cha. */
    @PutMapping("/{id}")
    ExamFolderResponse update(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                              @Valid @RequestBody ExamFolderRequest request) {
        return folderService.update(user.id(), id, request);
    }

    /** Chỉ xóa được thư mục rỗng. */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        folderService.delete(user.id(), id);
    }
}
