package vn.exampractice.examination.internal;

import jakarta.validation.constraints.NotNull;

/** Body của {@code PUT /api/exam/sessions/{id}/proctored}. */
record ProctoredRequest(
        @NotNull(message = "Không được để trống")
        Boolean proctored) {
}
