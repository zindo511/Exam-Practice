package vn.exampractice.examination.internal;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

/**
 * Body của {@code PUT /api/exam/attempts/{id}/answers/{questionId}}: gửi đúng một trong hai field, theo loại
 * câu (ADR-0025).
 *
 * @param selectedOption vị trí lựa chọn trong câu trắc nghiệm, bắt đầu từ 0
 * @param textAnswer     đáp án gõ cho câu trả lời ngắn; rỗng hoặc toàn khoảng trắng là xóa đáp án
 */
record AnswerRequest(
        @Min(value = 0, message = "Phải lớn hơn hoặc bằng 0")
        Integer selectedOption,

        @Size(max = Answer.MAX_TEXT_LENGTH, message = "Tối đa 200 ký tự")
        String textAnswer) {

    boolean isText() {
        return textAnswer != null;
    }

    @AssertTrue(message = "Gửi đúng một trong selectedOption và textAnswer")
    boolean isOneKind() {
        return (selectedOption == null) != (textAnswer == null);
    }
}
