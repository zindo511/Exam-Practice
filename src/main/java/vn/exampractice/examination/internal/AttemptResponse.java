package vn.exampractice.examination.internal;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import vn.exampractice.shared.storage.FileKey;

/**
 * Bài làm trả cho học sinh: câu hỏi, đáp án đã chọn, hạn chót, và kết quả tùy cài đặt của kỳ thi.
 *
 * <ul>
 *   <li><b>Không bao giờ</b> có đáp án đúng khi bài đang làm (README 3.3).</li>
 *   <li>{@code correctCount} và {@code score} chỉ có khi bài đã kết thúc và kỳ thi không ẩn điểm
 *       ({@link ResultVisibility}).</li>
 *   <li>{@code correctOption}, {@code acceptedAnswers} và {@code correct} của từng câu chỉ có khi kỳ thi cho
 *       xem đáp án và đã
 *       đóng ({@code answersRevealed = true}).</li>
 * </ul>
 *
 * @param attemptNumber lần thứ mấy của học sinh trong kỳ thi, từ 1 (ADR-0026)
 * @param proctored  có giám sát không; màn làm bài đọc lại mỗi lần tải để theo kịp khi giáo viên đổi (ADR-0022)
 * @param serverTime giờ server lúc trả response, để giao diện tính thời gian còn lại theo giờ server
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
     * @param acceptedAnswers rỗng trừ khi {@code answersRevealed} và là câu trả lời ngắn
     * @param correct         rỗng trừ khi {@code answersRevealed}
     * @param voided          câu đã hủy, tính đúng cho mọi bài (ADR-0027); luôn {@code false} khi bài còn đang làm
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
            Boolean correct,
            boolean voided) {
    }

    static AttemptResponse of(Attempt attempt, ExamSession session, Instant now) {
        boolean finished = attempt.getStatus().isFinished();
        boolean showScore = finished && session.getResultVisibility() != ResultVisibility.HIDDEN;
        boolean showAnswers = finished && session.getResultVisibility() == ResultVisibility.SCORE_AND_ANSWERS
                && session.getStatus() == SessionStatus.CLOSED;

        List<Item> items = session.getQuestions().stream()
                .map(question -> {
                    Answer answer = attempt.answerTo(question.getId()).orElse(null);
                    return new Item(question.getId(), question.getPosition(), question.getType(),
                            question.getContent(), FileKey.urlOf(question.getImageKey()), question.getOptions(),
                            answer == null ? null : answer.getSelectedOption(),
                            answer == null ? null : answer.getTextAnswer(),
                            showAnswers ? question.getCorrectOption() : null,
                            showAnswers ? question.getAcceptedAnswers() : null,
                            showAnswers ? question.answerKey().matches(answer) : null,
                            finished && question.isVoided());
                })
                .toList();

        List<Integer> adjustedPositions = finished
                ? session.getQuestions().stream()
                        .filter(SessionQuestion::isAdjusted)
                        .map(SessionQuestion::getPosition)
                        .toList()
                : List.of();

        return new AttemptResponse(attempt.getId(), attempt.getSessionId(), attempt.getAttemptNumber(),
                session.getTitle(), session.isProctored(),
                attempt.getStatus(),
                attempt.getStartedAt(), attempt.getDeadline(), attempt.getSubmittedAt(), now,
                attempt.answeredCount(), items.size(), session.getMaxScore(),
                showScore ? attempt.getCorrectCount() : null, showScore ? attempt.getScore() : null,
                showAnswers, adjustedPositions, items);
    }
}
