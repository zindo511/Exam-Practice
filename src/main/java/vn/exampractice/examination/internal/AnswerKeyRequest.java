package vn.exampractice.examination.internal;

import java.util.List;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Body của {@code PUT /api/exam/sessions/{id}/questions/{questionId}/answer-key} (ADR-0027): gửi đúng một trong
 * hai field, theo loại câu. Giới hạn giống khi soạn câu (ADR-0025).
 *
 * @param correctOption   đáp án đúng mới của câu trắc nghiệm, vị trí trong các lựa chọn, bắt đầu từ 0
 * @param acceptedAnswers các đáp án chấp nhận được mới của câu trả lời ngắn
 */
record AnswerKeyRequest(
        @Min(value = 0, message = "Phải lớn hơn hoặc bằng 0")
        Integer correctOption,

        @Size(min = 1, max = 10, message = "Phải có từ 1 đến 10 đáp án")
        List<@NotBlank(message = "Đáp án không được để trống")
             @Size(max = Answer.MAX_TEXT_LENGTH, message = "Mỗi đáp án tối đa 200 ký tự") String> acceptedAnswers) {

    boolean isText() {
        return acceptedAnswers != null;
    }

    @AssertTrue(message = "Gửi đúng một trong correctOption và acceptedAnswers")
    boolean isOneKind() {
        return (correctOption == null) != (acceptedAnswers == null);
    }
}
