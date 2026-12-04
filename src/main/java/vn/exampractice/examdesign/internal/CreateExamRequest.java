package vn.exampractice.examdesign.internal;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Body của {@code POST /api/design/exams}: như {@link ExamRequest}, thêm thư mục chứa đề (ADR-0028).
 *
 * @param durationMinutes thời lượng làm bài, tính bằng phút
 */
record CreateExamRequest(
        @NotBlank(message = "Không được để trống")
        @Size(max = Exam.MAX_TITLE_LENGTH, message = "Tối đa 200 ký tự")
        String title,

        @NotNull(message = "Không được để trống")
        @Min(value = 1, message = "Ít nhất 1 phút")
        @Max(value = Exam.MAX_DURATION_MINUTES, message = "Tối đa 300 phút")
        Integer durationMinutes,

        @NotNull(message = "Hãy chọn thư mục")
        Long folderId) {
}
