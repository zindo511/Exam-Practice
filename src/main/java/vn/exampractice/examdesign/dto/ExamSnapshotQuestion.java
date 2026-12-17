package vn.exampractice.examdesign.dto;

import java.util.List;

/**
 * Một câu trong snapshot đề: nội dung, các lựa chọn, đáp án đúng và trọng số điểm (ADR-0034).
 *
 * <p>Có đáp án đúng để server chấm; examination không được gửi {@code correctOption} hay
 * {@code acceptedAnswers} xuống trình duyệt học sinh (ADR-0003).
 *
 * @param position         thứ tự câu trong đề, bắt đầu từ 1
 * @param sourceQuestionId ID câu hỏi gốc trong ngân hàng, để truy vết
 * @param type             loại câu (ADR-0025)
 * @param options          các lựa chọn; rỗng với câu trả lời ngắn
 * @param correctOption    vị trí đáp án đúng trong {@code options}, bắt đầu từ 0; chỉ có với câu trắc nghiệm một đáp án
 * @param acceptedAnswers  các đáp án chấp nhận được của câu trả lời ngắn; rỗng ({@code null}) với loại khác
 * @param imageKey         key ảnh của câu (ADR-0023); rỗng nếu không có ảnh. File không bao giờ bị sửa nên chép
 *                         key là đủ
 * @param explanation      lời giải / giải thích đáp án; rỗng nếu chưa có. Không gửi xuống trình duyệt học sinh khi
 *                         đang làm bài
 * @param correctOptions   các vị trí đáp án đúng, đã sắp xếp; chỉ có với câu trắc nghiệm nhiều đáp án (ADR-0033)
 * @param correctFlags     đúng sai của từng ý; chỉ có với câu trắc nghiệm đúng sai (ADR-0034). {@code options} là 4 ý
 * @param weight           trọng số điểm của câu trong đề, từ 1 (ADR-0034)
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
        String explanation,
        List<Integer> correctOptions,
        List<Boolean> correctFlags,
        int weight) {

    public ExamSnapshotQuestion {
        options = List.copyOf(options);
        acceptedAnswers = acceptedAnswers == null ? null : List.copyOf(acceptedAnswers);
        correctOptions = correctOptions == null ? null : List.copyOf(correctOptions);
        correctFlags = correctFlags == null ? null : List.copyOf(correctFlags);
    }

    /** Câu không phải đúng sai, trọng số 1. */
    public ExamSnapshotQuestion(int position, Long sourceQuestionId, QuestionType type, String content,
                                List<String> options, Integer correctOption, List<String> acceptedAnswers,
                                String imageKey, String explanation, List<Integer> correctOptions) {
        this(position, sourceQuestionId, type, content, options, correctOption, acceptedAnswers, imageKey, explanation,
                correctOptions, null, 1);
    }

    public ExamSnapshotQuestion(int position, Long sourceQuestionId, QuestionType type, String content,
                                List<String> options, Integer correctOption, List<String> acceptedAnswers,
                                String imageKey, String explanation) {
        this(position, sourceQuestionId, type, content, options, correctOption, acceptedAnswers, imageKey, explanation,
                null);
    }

    public ExamSnapshotQuestion(int position, Long sourceQuestionId, QuestionType type, String content,
                                List<String> options, Integer correctOption, List<String> acceptedAnswers,
                                String imageKey) {
        this(position, sourceQuestionId, type, content, options, correctOption, acceptedAnswers, imageKey, null, null);
    }
}
