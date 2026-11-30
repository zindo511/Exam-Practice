package vn.exampractice.examdesign.internal;

import java.util.List;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Body của {@code POST /api/design/questions/existing}: nội dung các câu sắp nhập, để biết câu nào đã có trong
 * ngân hàng. Giới hạn bằng số câu tối đa mỗi lần nhập.
 */
record ExistingQuestionsRequest(
        @NotNull(message = "Không được để trống")
        @Size(max = QuestionBatchRequest.MAX_QUESTIONS, message = "Tối đa 100 câu mỗi lần")
        List<@NotNull(message = "Không được để trống") @Size(max = 2000, message = "Tối đa 2000 ký tự") String> contents) {
}
