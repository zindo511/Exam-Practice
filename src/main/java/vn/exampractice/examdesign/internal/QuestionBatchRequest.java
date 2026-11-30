package vn.exampractice.examdesign.internal;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Body của {@code POST /api/design/questions/batch}: nhiều câu hỏi lưu cùng lúc, ví dụ khi giáo viên
 * dán cả một đề soạn sẵn. Mỗi câu kiểm tra theo đúng luật của {@link QuestionRequest}.
 *
 * <p>Giới hạn {@value #MAX_QUESTIONS} câu mỗi lần, bằng số câu tối đa của một đề, để request không quá lớn.
 */
record QuestionBatchRequest(
        @NotNull(message = "Không được để trống")
        @Size(min = 1, max = QuestionBatchRequest.MAX_QUESTIONS, message = "Mỗi lần nhập từ 1 đến 100 câu")
        List<@NotNull(message = "Câu hỏi không được để trống") @Valid QuestionRequest> questions) {

    static final int MAX_QUESTIONS = 100;
}
