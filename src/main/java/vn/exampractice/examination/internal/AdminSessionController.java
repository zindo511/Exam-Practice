package vn.exampractice.examination.internal;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.exampractice.shared.web.PageResponse;

/**
 * Admin xem kỳ thi của mọi giáo viên, chỉ đọc (ADR-0030). Chỉ ADMIN gọi được: {@code SecurityConfig} giới hạn
 * {@code /api/admin/**}.
 */
@RestController
@RequestMapping("/api/admin/sessions")
class AdminSessionController {

    private final AdminSessionService service;

    AdminSessionController(AdminSessionService service) {
        this.service = service;
    }

    /** {@code ?teacherId=}, {@code ?status=} lọc; {@code ?keyword=} tìm theo tên hoặc mã tham gia. */
    @GetMapping
    PageResponse<AdminSessionResponse> list(@RequestParam(required = false) Long teacherId,
                                            @RequestParam(required = false) SessionStatus status,
                                            @RequestParam(required = false) String keyword,
                                            @ParameterObject Pageable pageable) {
        return service.list(teacherId, status, keyword, pageable);
    }

    @GetMapping("/stats")
    SessionStatsResponse stats() {
        return service.stats();
    }

    @GetMapping("/{id}")
    AdminSessionResponse get(@PathVariable Long id) {
        return service.get(id);
    }
}
