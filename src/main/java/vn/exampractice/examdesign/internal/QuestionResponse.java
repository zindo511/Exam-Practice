package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.List;

import vn.exampractice.examdesign.dto.Difficulty;
import vn.exampractice.examdesign.dto.QuestionType;
import vn.exampractice.shared.storage.FileKey;

/**
 * Câu hỏi trả cho giáo viên, kèm đáp án đúng. Dùng cho cả xem một câu và danh sách.
 *
 * @param options         các lựa chọn; rỗng với câu trả lời ngắn
 * @param correctOption   vị trí đáp án đúng; chỉ có với câu trắc nghiệm một đáp án
 * @param correctOptions  các vị trí đáp án đúng; chỉ có với câu trắc nghiệm nhiều đáp án (ADR-0033)
 * @param correctFlags    đúng sai của từng ý; chỉ có với câu trắc nghiệm đúng sai (ADR-0034)
 * @param acceptedAnswers các đáp án chấp nhận được của câu trả lời ngắn; rỗng với câu trắc nghiệm
 * @param imageKey    key ảnh, gửi lại khi sửa câu để giữ ảnh; rỗng nếu không có ảnh
 * @param imageUrl    đường dẫn hiện ảnh; rỗng nếu không có ảnh
 * @param explanation lời giải / giải thích đáp án; rỗng nếu chưa có
 * @param topicId     chuyên đề (ADR-0035); rỗng là chưa phân loại. Tên môn, chuyên đề giao diện lấy từ cây phân loại
 * @param difficulty  mức độ; rỗng là chưa phân loại
 * @param optionImageKeys key ảnh của từng lựa chọn (ADR-0036), gửi lại khi sửa câu để giữ hình; rỗng nếu không có
 * @param optionImageUrls đường dẫn hiện hình của từng lựa chọn, cùng thứ tự; rỗng nếu không có
 */
record QuestionResponse(
        Long id,
        QuestionType type,
        String content,
        List<String> options,
        Integer correctOption,
        List<Integer> correctOptions,
        List<Boolean> correctFlags,
        List<String> acceptedAnswers,
        String imageKey,
        String imageUrl,
        String explanation,
        Long topicId,
        Difficulty difficulty,
        Instant createdAt,
        Instant updatedAt,
        List<String> optionImageKeys,
        List<String> optionImageUrls) {

    static QuestionResponse from(Question question) {
        return new QuestionResponse(question.getId(), question.getType(), question.getContent(),
                question.getOptions(), question.getCorrectOption(), question.getCorrectOptions(),
                question.getCorrectFlags(), question.getAcceptedAnswers(),
                question.getImageKey(), imageUrl(question.getImageKey()), question.getExplanation(),
                question.getTopicId(), question.getDifficulty(), question.getCreatedAt(), question.getUpdatedAt(),
                question.getOptionImageKeys(), FileKey.urlsOf(question.getOptionImageKeys()));
    }

    /** Đường dẫn hiện ảnh, không cần đăng nhập (ADR-0023); rỗng nếu câu không có ảnh. */
    static String imageUrl(String imageKey) {
        return FileKey.urlOf(imageKey);
    }
}
