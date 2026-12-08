package vn.exampractice.examdesign.dto;

import java.util.List;

/**
 * Một câu trong snapshot đề: nội dung, các lựa chọn và đáp án đúng. Mỗi câu 1 điểm (ADR-0016).
 *
 * <p>Có đáp án đúng để server chấm; examination không được gửi {@code correctOption} hay
 * {@code acceptedAnswers} xuống trình duyệt học sinh (ADR-0003).
 *
 * @param position         thứ tự câu trong đề, bắt đầu từ 1
 * @param sourceQuestionId ID câu hỏi gốc trong ngân hàng, để truy vết
 * @param type             loại câu (ADR-0025)
 * @param options          các lựa chọn; rỗng với câu trả lời ngắn
 * @param correctOption    vị trí đáp án đúng trong {@code options}, bắt đầu từ 0; rỗng với câu trả lời ngắn
 * @param acceptedAnswers  các đáp án chấp nhận được của câu trả lời ngắn; rỗng ({@code null}) với câu trắc nghiệm
 * @param imageKey         key ảnh của câu (ADR-0023); rỗng nếu không có ảnh. File không bao giờ bị sửa nên chép
 *                         key là đủ
 * @param explanation      lời giải / giải thích đáp án; rỗng nếu chưa có. Không gửi xuống trình duyệt học sinh khi
 *                         đang làm bài
 */
public record ExamSnapshotQuestion(
        int position,
        Long sourceQuestionId,
        QuestionType type,
        String content,
        List<String> options,
        Integer correctOption,
        List<String> acceptedAnswers,
        String imageKey,
        String explanation) {

    public ExamSnapshotQuestion {
        options = List.copyOf(options);
        acceptedAnswers = acceptedAnswers == null ? null : List.copyOf(acceptedAnswers);
    }

    public ExamSnapshotQuestion(int position, Long sourceQuestionId, QuestionType type, String content,
                                List<String> options, Integer correctOption, List<String> acceptedAnswers,
                                String imageKey) {
        this(position, sourceQuestionId, type, content, options, correctOption, acceptedAnswers, imageKey, null);
    }
}
