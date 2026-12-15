package vn.exampractice.examination.internal;

import java.util.List;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Body của {@code PUT /api/exam/sessions/{id}/questions/{questionId}/answer-key} (ADR-0027): gửi đúng một trong
 * ba field, theo loại câu. Giới hạn giống khi soạn câu (ADR-0025, ADR-0033).
 *
 * @param correctOption   đáp án đúng mới của câu trắc nghiệm, vị trí trong các lựa chọn, bắt đầu từ 0
 * @param acceptedAnswers các đáp án chấp nhận được mới của câu trả lời ngắn
 * @param correctOptions  các đáp án đúng mới của câu nhiều đáp án, vị trí trong các lựa chọn
 */
record AnswerKeyRequest(
        @Min(value = 0, message = "Phải lớn hơn hoặc bằng 0")
        Integer correctOption,

        @Size(min = 1, max = 10, message = "Phải có từ 1 đến 10 đáp án")
        List<@NotBlank(message = "Đáp án không được để trống")
             @Size(max = Answer.MAX_TEXT_LENGTH, message = "Mỗi đáp án tối đa 200 ký tự") String> acceptedAnswers,

        @Size(min = 1, max = 6, message = "Phải có từ 1 đến 6 đáp án đúng")
        List<@NotNull(message = "Không được để trống")
             @Min(value = 0, message = "Phải lớn hơn hoặc bằng 0") Integer> correctOptions) {

    AnswerKeyRequest(Integer correctOption, List<String> acceptedAnswers) {
        this(correctOption, acceptedAnswers, null);
    }

    /** Loại câu mà body này sửa đáp án. */
    QuestionType kind() {
        if (acceptedAnswers != null) {
            return QuestionType.SHORT_ANSWER;
        }
        return correctOptions != null ? QuestionType.MULTIPLE_CHOICE : QuestionType.SINGLE_CHOICE;
    }

    @AssertTrue(message = "Gửi đúng một trong correctOption, correctOptions và acceptedAnswers")
    boolean isOneKind() {
        int kinds = (correctOption == null ? 0 : 1) + (acceptedAnswers == null ? 0 : 1) + (correctOptions == null ? 0 : 1);
        return kinds == 1;
    }
}
