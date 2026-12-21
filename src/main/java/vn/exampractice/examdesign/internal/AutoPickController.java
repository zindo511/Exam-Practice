package vn.exampractice.examdesign.internal;

import java.util.List;

import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import vn.exampractice.shared.security.AuthenticatedUser;

/** Bốc câu tự động theo ma trận khi soạn đề (ADR-0035). Chỉ TEACHER gọi được (tiền tố {@code /api/design/**}). */
@RestController
class AutoPickController {

    private final AutoPickService autoPickService;

    AutoPickController(AutoPickService autoPickService) {
        this.autoPickService = autoPickService;
    }

    /**
     * Câu bốc được theo các quy tắc, theo thứ tự quy tắc. Không ghi vào đề: giao diện thêm vào danh sách đang soạn,
     * giáo viên lưu bằng {@code PUT /api/design/exams/{id}/questions}. Dùng {@code POST} vì mỗi lần gọi ra kết quả
     * ngẫu nhiên khác nhau và body có thể dài.
     */
    @PostMapping("/api/design/exams/{id}/auto-pick")
    List<QuestionResponse> pick(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                @Valid @RequestBody AutoPickRequest request) {
        return autoPickService.pick(user.id(), id, request);
    }
}
