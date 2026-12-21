package vn.exampractice.examination.internal;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import vn.exampractice.shared.storage.FileKey;

/**
 * Bài làm trả cho học sinh: câu hỏi, đáp án đã chọn, hạn chót, và kết quả tùy cài đặt của kỳ thi.
 *
 * <ul>
 *   <li><b>Không bao giờ</b> có đáp án đúng khi bài đang làm (README 3.3).</li>
 *   <li>{@code correctCount} và {@code score} chỉ có khi bài đã kết thúc và kỳ thi không ẩn điểm
 *       ({@link ResultVisibility}).</li>
 *   <li>{@code correctOption}, {@code correctOptions}, {@code correctFlags}, {@code acceptedAnswers}, {@code correct},
 *       {@code earnedPoints} và {@code maxPoints} của từng câu chỉ có khi kỳ thi cho xem đáp án và đã đóng
 *       ({@code answersRevealed = true}).</li>
 * </ul>
 *
 * @param attemptNumber lần thứ mấy của học sinh trong kỳ thi, từ 1 (ADR-0026)
 * @param proctored  có giám sát không; màn làm bài đọc lại mỗi lần tải để theo kịp khi giáo viên đổi (ADR-0022)
 * @param serverTime giờ server lúc trả response, để giao diện tính thời gian còn lại theo giờ server
 * @param correctCount  số câu đúng hoàn toàn; khi các câu có trọng số khác nhau thì không suy ra được điểm, điểm lấy
 *                      từ {@code score}
 * @param adjustedPositions số thứ tự các câu đang khác bản chụp đề vì giáo viên sửa đáp án hoặc hủy (ADR-0027), để
 *                          báo điểm đã được chấm lại; rỗng khi bài còn đang làm
 */
record AttemptResponse(
        Long id,
        Long sessionId,
        int attemptNumber,
        String title,
        boolean proctored,
        AttemptStatus status,
        Instant startedAt,
        Instant deadline,
        Instant submittedAt,
        Instant serverTime,
        int answeredCount,
        int totalQuestions,
        int maxScore,
        Integer correctCount,
        BigDecimal score,
        boolean answersRevealed,
        List<Integer> adjustedPositions,
        List<Item> questions) {

    /**
     * Một câu trong bài làm.
     *
     * @param questionId      ID câu trong bản chụp đề; dùng trong {@code PUT .../answers/{questionId}}
     * @param type            loại câu (ADR-0025)
     * @param imageUrl        đường dẫn ảnh của câu, không cần đăng nhập; rỗng nếu không có ảnh
     * @param options         các lựa chọn; rỗng với câu trả lời ngắn
     * @param selectedOption  lựa chọn đã lưu (câu trắc nghiệm), rỗng nếu chưa trả lời
     * @param textAnswer      đáp án đã gõ (câu trả lời ngắn), rỗng nếu chưa trả lời
     * @param correctOption   rỗng trừ khi {@code answersRevealed} và là câu trắc nghiệm
     * @param selectedOptions các lựa chọn đã lưu (câu nhiều đáp án, ADR-0033), theo vị trí hiển thị; rỗng nếu chưa trả
     *                        lời
     * @param correctOptions  rỗng trừ khi {@code answersRevealed} và là câu nhiều đáp án
     * @param acceptedAnswers rỗng trừ khi {@code answersRevealed} và là câu trả lời ngắn
     * @param explanation     lời giải / giải thích đáp án; rỗng trừ khi {@code answersRevealed} và câu có lời giải
     * @param correct         đúng hoàn toàn (câu đúng sai phải đúng cả 4 ý); rỗng trừ khi {@code answersRevealed}
     * @param voided          câu đã hủy, tính đúng cho mọi bài (ADR-0027); luôn {@code false} khi bài còn đang làm
     * @param trueFalse       đúng sai đã lưu cho 4 ý (câu đúng sai, ADR-0034), {@code null} ở ý chưa trả lời; rỗng nếu
     *                        chưa trả lời câu
     * @param correctFlags    rỗng trừ khi {@code answersRevealed} và là câu đúng sai
     * @param earnedPoints    điểm câu đạt được theo thang của kỳ thi, làm tròn 2 chữ số, chỉ để hiển thị; rỗng trừ khi
     *                        {@code answersRevealed}
     * @param maxPoints       điểm tối đa của câu theo thang của kỳ thi; rỗng trừ khi {@code answersRevealed}
     * @param difficulty      mức độ của câu lúc mở kỳ thi (ADR-0035), hiện cho học sinh cả khi đang làm; rỗng nếu câu
     *                        chưa phân loại
     * @param optionImageUrls đường dẫn hình của từng lựa chọn (ADR-0036), cùng thứ tự với {@code options}; rỗng nếu
     *                        không lựa chọn nào có hình, phần tử rỗng là lựa chọn không có hình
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
            Boolean correct,
            boolean voided,
            List<Integer> selectedOptions,
            List<Integer> correctOptions,
            List<Boolean> trueFalse,
            List<Boolean> correctFlags,
            BigDecimal earnedPoints,
            BigDecimal maxPoints,
            Difficulty difficulty,
            List<String> optionImageUrls) {
    }

    static AttemptResponse of(Attempt attempt, ExamSession session, Instant now) {
        boolean finished = attempt.getStatus().isFinished();
        boolean showScore = finished && session.getResultVisibility() != ResultVisibility.HIDDEN;
        boolean showAnswers = finished && session.getResultVisibility() == ResultVisibility.SCORE_AND_ANSWERS
                && session.getStatus() == SessionStatus.CLOSED;

        Grading grading = showAnswers ? session.grading() : null;
        AttemptOrder order = attempt.order();
        List<SessionQuestion> orderedQuestions = order.orderQuestions(session.getQuestions());

        List<Item> items = new ArrayList<>(orderedQuestions.size());
        List<Integer> adjustedPositions = new ArrayList<>();
        for (int i = 0; i < orderedQuestions.size(); i++) {
            SessionQuestion question = orderedQuestions.get(i);
            int displayPosition = i + 1;
            Answer answer = attempt.answerTo(question.getId()).orElse(null);
            Integer selectedOption = answer == null ? null : order.toDisplayOption(question, answer.getSelectedOption());
            Integer correctOption = showAnswers ? order.toDisplayOption(question, question.getCorrectOption()) : null;
            List<Integer> selectedOptions = answer == null ? null
                    : order.toDisplayOptions(question, answer.getSelectedOptions());
            List<Integer> correctOptions = showAnswers ? order.toDisplayOptions(question, question.getCorrectOptions())
                    : null;
            items.add(new Item(question.getId(), displayPosition, question.getType(),
                    question.getContent(), FileKey.urlOf(question.getImageKey()), order.orderOptions(question),
                    selectedOption,
                    answer == null ? null : answer.getTextAnswer(),
                    correctOption,
                    showAnswers ? question.getAcceptedAnswers() : null,
                    showAnswers ? question.getExplanation() : null,
                    showAnswers ? question.answerKey().matches(answer) : null,
                    finished && question.isVoided(), selectedOptions, correctOptions,
                    answer == null ? null : answer.getTrueFalse(),
                    showAnswers ? question.getCorrectFlags() : null,
                    showAnswers ? grading.earnedPoints(question.getId(), answer) : null,
                    showAnswers ? grading.maxPoints(question.getId()) : null,
                    question.getDifficulty(), order.orderOptionImageUrls(question)));
            if (finished && question.isAdjusted()) {
                adjustedPositions.add(displayPosition);
            }
        }

        return new AttemptResponse(attempt.getId(), attempt.getSessionId(), attempt.getAttemptNumber(),
                session.getTitle(), session.isProctored(),
                attempt.getStatus(),
                attempt.getStartedAt(), attempt.getDeadline(), attempt.getSubmittedAt(), now,
                attempt.answeredCount(), items.size(), session.getMaxScore(),
                showScore ? attempt.getCorrectCount() : null, showScore ? attempt.getScore() : null,
                showAnswers, List.copyOf(adjustedPositions), List.copyOf(items));
    }
}
