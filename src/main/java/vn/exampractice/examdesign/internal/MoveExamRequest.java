package vn.exampractice.examdesign.internal;

import jakarta.validation.constraints.NotNull;

/** Body của {@code PUT /api/design/exams/{id}/folder}: thư mục mới của đề. */
record MoveExamRequest(
        @NotNull(message = "Hãy chọn thư mục")
        Long folderId) {
}
