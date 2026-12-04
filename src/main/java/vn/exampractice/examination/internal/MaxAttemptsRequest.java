package vn.exampractice.examination.internal;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** Body của {@code PUT /api/exam/sessions/{id}/max-attempts} (ADR-0026). */
record MaxAttemptsRequest(
        @NotNull(message = "Không được để trống")
        @Min(value = ExamSession.UNLIMITED_ATTEMPTS, message = "Số lần làm bài từ 1 đến 100, hoặc 0 là không giới hạn")
        @Max(value = ExamSession.MAX_ATTEMPTS_LIMIT, message = "Số lần làm bài từ 1 đến 100, hoặc 0 là không giới hạn")
        Integer maxAttempts) {
}
