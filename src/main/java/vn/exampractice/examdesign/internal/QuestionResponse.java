package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.List;

import vn.exampractice.shared.storage.FileKey;

/**
 * Câu hỏi trả cho giáo viên, kèm đáp án đúng. Dùng cho cả xem một câu và danh sách.
 *
 * @param imageKey key ảnh, gửi lại khi sửa câu để giữ ảnh; rỗng nếu không có ảnh
 * @param imageUrl đường dẫn hiện ảnh; rỗng nếu không có ảnh
 */
record QuestionResponse(
        Long id,
        String content,
        List<String> options,
        int correctOption,
        String imageKey,
        String imageUrl,
        Instant createdAt,
        Instant updatedAt) {

    static QuestionResponse from(Question question) {
        return new QuestionResponse(question.getId(), question.getContent(), question.getOptions(),
                question.getCorrectOption(), question.getImageKey(), imageUrl(question.getImageKey()),
                question.getCreatedAt(), question.getUpdatedAt());
    }

    /** Đường dẫn hiện ảnh, không cần đăng nhập (ADR-0023); rỗng nếu câu không có ảnh. */
    static String imageUrl(String imageKey) {
        return FileKey.urlOf(imageKey);
    }
}
