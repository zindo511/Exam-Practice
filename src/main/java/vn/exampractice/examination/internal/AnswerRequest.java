package vn.exampractice.examination.internal;

import java.util.List;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Body của {@code PUT /api/exam/attempts/{id}/answers/{questionId}}: gửi đúng một trong ba field, theo loại
 * câu (ADR-0025, ADR-0033). Vị trí lựa chọn là vị trí hiển thị cho học sinh.
 *
 * @param selectedOption  vị trí lựa chọn trong câu trắc nghiệm một đáp án, bắt đầu từ 0
 * @param textAnswer      đáp án gõ cho câu trả lời ngắn; rỗng hoặc toàn khoảng trắng là xóa đáp án
 * @param selectedOptions các vị trí đã chọn trong câu trắc nghiệm nhiều đáp án; rỗng là xóa đáp án
 */
record AnswerRequest(
        @Min(value = 0, message = "Phải lớn hơn hoặc bằng 0")
        Integer selectedOption,

        @Size(max = Answer.MAX_TEXT_LENGTH, message = "Tối đa 200 ký tự")
        String textAnswer,

        @Size(max = 6, message = "Tối đa 6 lựa chọn")
        List<@NotNull(message = "Không được để trống")
             @Min(value = 0, message = "Phải lớn hơn hoặc bằng 0") Integer> selectedOptions) {

    AnswerRequest(Integer selectedOption, String textAnswer) {
        this(selectedOption, textAnswer, null);
    }

    /** Loại câu mà body này trả lời. */
    QuestionType kind() {
        if (textAnswer != null) {
            return QuestionType.SHORT_ANSWER;
        }
        return selectedOptions != null ? QuestionType.MULTIPLE_CHOICE : QuestionType.SINGLE_CHOICE;
    }

    @AssertTrue(message = "Gửi đúng một trong selectedOption, selectedOptions và textAnswer")
    boolean isOneKind() {
        int kinds = (selectedOption == null ? 0 : 1) + (textAnswer == null ? 0 : 1) + (selectedOptions == null ? 0 : 1);
        return kinds == 1;
    }
}
