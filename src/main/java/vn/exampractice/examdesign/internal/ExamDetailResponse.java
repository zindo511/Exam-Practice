package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import vn.exampractice.examdesign.dto.QuestionType;

/**
 * Chi tiết đề trả cho giáo viên: thông tin đề và danh sách câu theo thứ tự, mỗi câu kèm nội dung,
 * các lựa chọn và đáp án đúng (vị trí lựa chọn, các vị trí lựa chọn của câu nhiều đáp án, hoặc các đáp án chấp nhận
 * được của câu trả lời ngắn).
 */
record ExamDetailResponse(
        Long id,
        Long folderId,
        String title,
        int durationMinutes,
        int questionCount,
        List<Item> questions,
        Instant createdAt,
        Instant updatedAt) {

    /** Một câu trong đề. {@code position} bắt đầu từ 1; {@code imageUrl} và {@code explanation} rỗng nếu chưa có. */
    record Item(
            int position,
            Long questionId,
            QuestionType type,
            String content,
            String imageUrl,
            List<String> options,
            Integer correctOption,
            List<Integer> correctOptions,
            List<String> acceptedAnswers,
            String explanation) {
    }

    /**
     * @param questionsById câu hỏi của đề, lấy một lần bằng {@code findAllById}; phải có đủ mọi câu
     *                      trong đề
     */
    static ExamDetailResponse from(Exam exam, Map<Long, Question> questionsById) {
        List<Item> items = exam.getQuestions().stream()
                .map(entry -> {
                    Question question = questionsById.get(entry.getQuestionId());
                    return new Item(entry.getPosition(), question.getId(), question.getType(),
                            question.getContent(), QuestionResponse.imageUrl(question.getImageKey()),
                            question.getOptions(), question.getCorrectOption(), question.getCorrectOptions(),
                            question.getAcceptedAnswers(),
                            question.getExplanation());
                })
                .toList();
        return new ExamDetailResponse(exam.getId(), exam.getFolderId(), exam.getTitle(), exam.getDurationMinutes(), items.size(),
                items, exam.getCreatedAt(), exam.getUpdatedAt());
    }
}
