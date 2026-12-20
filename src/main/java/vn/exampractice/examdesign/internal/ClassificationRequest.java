package vn.exampractice.examdesign.internal;

import java.util.List;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import vn.exampractice.examdesign.dto.Difficulty;

/**
 * Body của {@code PUT /api/design/questions/classification}: gán cùng chuyên đề và/hoặc mức độ cho nhiều câu
 * (ADR-0035). Trường bỏ trống thì giữ nguyên giá trị cũ của từng câu.
 *
 * @param questionIds tối đa {@value QuestionBatchRequest#MAX_QUESTIONS} câu, trùng thì chỉ tính một lần
 */
record ClassificationRequest(
        @NotEmpty(message = "Chọn ít nhất 1 câu")
        @Size(max = QuestionBatchRequest.MAX_QUESTIONS, message = "Mỗi lần phân loại tối đa 100 câu")
        List<@NotNull(message = "Không được để trống") Long> questionIds,

        Long topicId,

        Difficulty difficulty) {

    @AssertTrue(message = "Chọn chuyên đề hoặc mức độ")
    boolean isAnyChange() {
        return topicId != null || difficulty != null;
    }
}
