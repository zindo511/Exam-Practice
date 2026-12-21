package vn.exampractice.examination.internal;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import vn.exampractice.identity.dto.UserSummary;
import vn.exampractice.shared.storage.FileKey;

/**
 * Chi tiết một bài làm cho giáo viên: từng câu, học sinh chọn hay gõ gì, đáp án đúng.
 *
 * <p>Khác {@link AttemptResponse} của học sinh: giáo viên <b>luôn</b> thấy đáp án đúng và điểm, kể cả
 * khi bài còn đang làm hay kỳ thi ẩn kết quả với học sinh.
 *
 * @param username     rỗng nếu không tìm thấy tài khoản
 * @param fullName     rỗng nếu không tìm thấy tài khoản
 * @param attemptNumber lần thứ mấy của học sinh trong kỳ thi, từ 1 (ADR-0026)
 * @param correctCount số câu đúng hoàn toàn; rỗng khi bài còn đang làm
 * @param score        rỗng khi bài còn đang làm
 */
record TeacherAttemptResponse(
        Long attemptId,
        Long sessionId,
        Long studentId,
        String username,
        String fullName,
        int attemptNumber,
        AttemptStatus status,
        Instant startedAt,
        Instant deadline,
        Instant submittedAt,
        int maxScore,
        Integer correctCount,
        BigDecimal score,
        int answeredCount,
        int totalQuestions,
        List<Item> questions) {

    /**
     * Một câu trong bài làm.
     *
     * @param type            loại câu (ADR-0025)
     * @param imageUrl        đường dẫn ảnh của câu; rỗng nếu không có ảnh
     * @param options         các lựa chọn; rỗng với câu trả lời ngắn
     * @param selectedOption  lựa chọn của học sinh (câu trắc nghiệm), rỗng nếu bỏ trống
     * @param textAnswer      đáp án học sinh gõ (câu trả lời ngắn), rỗng nếu bỏ trống
     * @param correctOption   đáp án đúng của câu trắc nghiệm; rỗng với câu trả lời ngắn
     * @param acceptedAnswers các đáp án chấp nhận được của câu trả lời ngắn; rỗng với câu trắc nghiệm
     * @param selectedOptions các lựa chọn của học sinh (câu nhiều đáp án, ADR-0033), rỗng nếu bỏ trống
     * @param correctOptions  các đáp án đúng của câu nhiều đáp án; rỗng với loại khác
     * @param explanation     lời giải / giải thích đáp án; rỗng nếu chưa có
     * @param correct         đúng hoàn toàn (câu đúng sai phải đúng cả 4 ý); {@code false} cả khi học sinh bỏ trống;
     *                        câu đã hủy luôn {@code true}
     * @param voided          câu đã hủy, tính đúng cho mọi bài (ADR-0027)
     * @param trueFalse       đúng sai học sinh chọn cho 4 ý (câu đúng sai, ADR-0034), {@code null} ở ý chưa trả lời;
     *                        rỗng nếu bỏ trống câu
     * @param correctFlags    đúng sai của 4 ý; rỗng với loại khác
     * @param earnedPoints    điểm câu đạt được theo thang của kỳ thi, làm tròn 2 chữ số, chỉ để hiển thị
     * @param maxPoints       điểm tối đa của câu theo thang của kỳ thi
     * @param topicName       tên chuyên đề lúc mở kỳ thi (ADR-0035), để gom điểm theo chuyên đề; rỗng nếu câu chưa
     *                        phân loại
     * @param difficulty      mức độ lúc mở kỳ thi; rỗng nếu câu chưa phân loại
     * @param optionImageUrls đường dẫn hình của từng lựa chọn (ADR-0036), theo thứ tự gốc như {@code options}; rỗng
     *                        nếu không lựa chọn nào có hình
     */
    record Item(
            Long questionId,
            int position,
            QuestionType type,
            String content,
            String imageUrl,
            List<String> options,
            Integer selectedOption,
            String textAnswer,
            Integer correctOption,
            List<String> acceptedAnswers,
            String explanation,
            boolean correct,
            boolean voided,
            List<Integer> selectedOptions,
            List<Integer> correctOptions,
            List<Boolean> trueFalse,
            List<Boolean> correctFlags,
            BigDecimal earnedPoints,
            BigDecimal maxPoints,
            String topicName,
            Difficulty difficulty,
            List<String> optionImageUrls) {
    }

    /** @param user {@code null} nếu không tìm thấy tài khoản */
    static TeacherAttemptResponse of(Attempt attempt, ExamSession session, UserSummary user) {
        Grading grading = session.grading();
        List<Item> items = new ArrayList<>();
        for (SessionQuestion question : session.getQuestions()) {
            Answer answer = attempt.answerTo(question.getId()).orElse(null);
            items.add(new Item(question.getId(), question.getPosition(), question.getType(), question.getContent(),
                    FileKey.urlOf(question.getImageKey()), question.getOptions(),
                    answer == null ? null : answer.getSelectedOption(),
                    answer == null ? null : answer.getTextAnswer(),
                    question.getCorrectOption(), question.getAcceptedAnswers(), question.getExplanation(),
                    question.answerKey().matches(answer), question.isVoided(),
                    answer == null ? null : answer.getSelectedOptions(), question.getCorrectOptions(),
                    answer == null ? null : answer.getTrueFalse(), question.getCorrectFlags(),
                    grading.earnedPoints(question.getId(), answer), grading.maxPoints(question.getId()),
                    question.getTopicName(), question.getDifficulty(), FileKey.urlsOf(question.getOptionImageKeys())));
        }

        return new TeacherAttemptResponse(attempt.getId(), attempt.getSessionId(), attempt.getStudentId(),
                user == null ? null : user.username(), user == null ? null : user.fullName(),
                attempt.getAttemptNumber(), attempt.getStatus(), attempt.getStartedAt(), attempt.getDeadline(), attempt.getSubmittedAt(),
                session.getMaxScore(), attempt.getCorrectCount(), attempt.getScore(),
                attempt.answeredCount(), items.size(), items);
    }
}
