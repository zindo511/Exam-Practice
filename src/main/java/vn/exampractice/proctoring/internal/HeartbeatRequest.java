package vn.exampractice.proctoring.internal;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/**
 * Body của {@code POST /api/proctor/attempts/{attemptId}/heartbeat} (ADR-0031).
 *
 * @param currentQuestion thứ tự câu học sinh đang xem trên màn hình (từ 1); có thể rỗng
 */
record HeartbeatRequest(
        @Min(value = 1, message = "Số câu phải lớn hơn hoặc bằng 1")
        @Max(value = 100, message = "Số câu tối đa là 100")
        Integer currentQuestion) {
}
