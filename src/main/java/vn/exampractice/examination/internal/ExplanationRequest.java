package vn.exampractice.examination.internal;

import jakarta.validation.constraints.Size;

/**
 * Body của {@code PUT /api/exam/sessions/{sessionId}/questions/{questionId}/explanation}. Chuỗi rỗng hoặc
 * {@code null} là xóa lời giải.
 */
record ExplanationRequest(
        @Size(max = SessionQuestion.MAX_EXPLANATION_LENGTH, message = "Tối đa 4000 ký tự")
        String explanation) {
}
