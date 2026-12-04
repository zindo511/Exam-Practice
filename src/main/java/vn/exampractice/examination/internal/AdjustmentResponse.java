package vn.exampractice.examination.internal;

/**
 * Kết quả sửa đáp án hoặc hủy câu (ADR-0027).
 *
 * @param question      câu sau khi điều chỉnh
 * @param regradedCount số bài đã kết thúc được chấm lại; bài đang làm tự chấm theo đáp án mới lúc kết thúc
 */
record AdjustmentResponse(SessionQuestionResponse question, int regradedCount) {
}
