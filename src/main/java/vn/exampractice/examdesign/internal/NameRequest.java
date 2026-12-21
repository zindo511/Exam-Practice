package vn.exampractice.examdesign.internal;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Body tạo và đổi tên môn ({@code /api/design/subjects}) hoặc chuyên đề ({@code /api/design/topics}), ADR-0035.
 */
record NameRequest(
        @NotBlank(message = "Không được để trống")
        @Size(max = Subject.MAX_NAME_LENGTH, message = "Tối đa 100 ký tự")
        String name) {
}
