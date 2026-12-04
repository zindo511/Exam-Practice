package vn.exampractice.examination.internal;

import jakarta.validation.constraints.NotNull;

/**
 * Body của {@code PUT /api/exam/sessions/{id}/questions/{questionId}/voided} (ADR-0027).
 *
 * @param voided {@code true} là hủy câu (tính đúng cho mọi bài), {@code false} là bỏ hủy
 */
record VoidedRequest(@NotNull(message = "Không được để trống") Boolean voided) {
}
