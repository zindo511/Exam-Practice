package vn.exampractice.examdesign.internal;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Body của {@code POST /api/design/questions/duplicates}: các câu sắp nhập, theo thứ tự trong đoạn dán. Không
 * kiểm tra đủ luật như khi tạo câu: câu đang có lỗi vẫn được gửi để giữ đúng vị trí, chỉ giới hạn kích thước.
 */
record DuplicateCheckRequest(
        @NotNull(message = "Không được để trống")
        @Size(max = QuestionBatchRequest.MAX_QUESTIONS, message = "Tối đa 100 câu mỗi lần")
        List<@NotNull(message = "Không được để trống") @Valid Item> questions) {

    record Item(
            @NotNull(message = "Không được để trống")
            @Size(max = 2000, message = "Tối đa 2000 ký tự")
            String content,

            @NotNull(message = "Không được để trống")
            @Size(max = Question.MAX_OPTIONS, message = "Tối đa 6 lựa chọn")
            List<@NotNull(message = "Không được để trống") @Size(max = 500, message = "Mỗi lựa chọn tối đa 500 ký tự") String> options) {
    }
}
