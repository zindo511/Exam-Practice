package vn.exampractice.examination.internal;

import java.time.Instant;
import java.util.List;

import vn.exampractice.shared.storage.FileKey;

/**
 * Một câu trong bản chụp đề của kỳ thi, cho giáo viên: luôn kèm đáp án đúng, để sửa đáp án hoặc hủy câu
 * (ADR-0027).
 *
 * @param sourceQuestionId ID câu gốc trong ngân hàng, để giao diện sửa luôn câu gốc
 * @param imageUrl         đường dẫn ảnh của câu; rỗng nếu không có ảnh
 * @param options          các lựa chọn; rỗng với câu trả lời ngắn
 * @param correctOption    chỉ có với câu trắc nghiệm một đáp án
 * @param correctOptions   chỉ có với câu trắc nghiệm nhiều đáp án (ADR-0033)
 * @param correctFlags     đúng sai của 4 ý; chỉ có với câu trắc nghiệm đúng sai (ADR-0034)
 * @param weight           trọng số điểm của câu trong kỳ thi (ADR-0034)
 * @param acceptedAnswers  rỗng với câu trắc nghiệm
 * @param explanation      lời giải / giải thích đáp án; rỗng nếu chưa có
 * @param voided           câu đã hủy, được tính đúng cho mọi bài
 * @param adjusted         câu đang khác bản chụp đề (đã hủy, hoặc đáp án khác đáp án gốc)
 * @param adjustedAt       lần cuối sửa đáp án, hủy hoặc bỏ hủy; rỗng nếu chưa đụng tới
 * @param optionImageUrls  đường dẫn hình của từng lựa chọn (ADR-0036); rỗng nếu không lựa chọn nào có hình
 */
record SessionQuestionResponse(
        Long id,
        int position,
        Long sourceQuestionId,
        QuestionType type,
        String content,
        String imageUrl,
        List<String> options,
        Integer correctOption,
        List<Integer> correctOptions,
        List<String> acceptedAnswers,
        String explanation,
        boolean voided,
        boolean adjusted,
        Instant adjustedAt,
        List<Boolean> correctFlags,
        int weight,
        List<String> optionImageUrls) {

    static SessionQuestionResponse from(SessionQuestion question) {
        return new SessionQuestionResponse(question.getId(), question.getPosition(), question.getSourceQuestionId(),
                question.getType(), question.getContent(), FileKey.urlOf(question.getImageKey()), question.getOptions(),
                question.getCorrectOption(), question.getCorrectOptions(), question.getAcceptedAnswers(), question.getExplanation(), question.isVoided(),
                question.isAdjusted(), question.getAdjustedAt(), question.getCorrectFlags(), question.getWeight(),
                FileKey.urlsOf(question.getOptionImageKeys()));
    }
}
