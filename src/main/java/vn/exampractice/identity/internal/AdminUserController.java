package vn.exampractice.identity.internal;

import jakarta.validation.Valid;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.exampractice.shared.security.AuthenticatedUser;
import vn.exampractice.shared.web.PageResponse;

/**
 * Admin quản lý tài khoản (ADR-0030). Chỉ ADMIN gọi được: {@code SecurityConfig} giới hạn {@code /api/admin/**}.
 */
@RestController
@RequestMapping("/api/admin/users")
class AdminUserController {

    private final AdminUserService service;

    AdminUserController(AdminUserService service) {
        this.service = service;
    }

    /** {@code ?role=}, {@code ?status=} để lọc; {@code ?keyword=} tìm theo username hoặc họ tên. */
    @GetMapping
    PageResponse<UserResponse> list(@RequestParam(required = false) Role role,
                                    @RequestParam(required = false) AccountStatus status,
                                    @RequestParam(required = false) String keyword,
                                    @ParameterObject Pageable pageable) {
        return service.list(role, status, keyword, pageable);
    }

    @GetMapping("/stats")
    UserStatsResponse stats() {
        return service.stats();
    }

    /** Duyệt giáo viên đang chờ. */
    @PostMapping("/{id}/approve")
    UserResponse approve(@PathVariable Long id) {
        return service.approve(id);
    }

    /** Từ chối giáo viên đang chờ: tài khoản bị khóa. */
    @PostMapping("/{id}/reject")
    UserResponse reject(@AuthenticationPrincipal AuthenticatedUser admin, @PathVariable Long id) {
        return service.reject(admin.id(), id);
    }

    @PostMapping("/{id}/lock")
    UserResponse lock(@AuthenticationPrincipal AuthenticatedUser admin, @PathVariable Long id) {
        return service.lock(admin.id(), id);
    }

    @PostMapping("/{id}/unlock")
    UserResponse unlock(@PathVariable Long id) {
        return service.unlock(id);
    }

    @PutMapping("/{id}/role")
    UserResponse changeRole(@AuthenticationPrincipal AuthenticatedUser admin, @PathVariable Long id,
                            @Valid @RequestBody ChangeRoleRequest request) {
        return service.changeRole(admin.id(), id, request.role());
    }

    @PutMapping("/{id}/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void resetPassword(@PathVariable Long id, @Valid @RequestBody ResetPasswordRequest request) {
        service.resetPassword(id, request.password());
    }
}
