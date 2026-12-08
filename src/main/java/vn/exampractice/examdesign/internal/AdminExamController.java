package vn.exampractice.examdesign.internal;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.exampractice.shared.web.PageResponse;

/**
 * Admin xem đề của mọi giáo viên, chỉ đọc (ADR-0030). Chỉ ADMIN gọi được: {@code SecurityConfig} giới hạn
 * {@code /api/admin/**}.
 */
@RestController
@RequestMapping("/api/admin/exams")
class AdminExamController {

    private final AdminExamService service;

    AdminExamController(AdminExamService service) {
        this.service = service;
    }

    /** {@code ?teacherId=} lọc theo giáo viên; {@code ?keyword=} tìm theo tiêu đề. */
    @GetMapping
    PageResponse<AdminExamResponse> list(@RequestParam(required = false) Long teacherId,
                                         @RequestParam(required = false) String keyword,
                                         @ParameterObject Pageable pageable) {
        return service.list(teacherId, keyword, pageable);
    }

    @GetMapping("/stats")
    ExamDesignStatsResponse stats() {
        return service.stats();
    }

    @GetMapping("/{id}")
    ExamDetailResponse get(@PathVariable Long id) {
        return service.get(id);
    }
}
