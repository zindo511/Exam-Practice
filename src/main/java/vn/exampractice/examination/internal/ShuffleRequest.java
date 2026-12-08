package vn.exampractice.examination.internal;

import jakarta.validation.constraints.NotNull;

/** Body của {@code PUT /api/exam/sessions/{id}/shuffle}. */
record ShuffleRequest(
        @NotNull(message = "Không được để trống")
        Boolean shuffleQuestions,

        @NotNull(message = "Không được để trống")
        Boolean shuffleOptions) {
}
