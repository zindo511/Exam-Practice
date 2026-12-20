package vn.exampractice.examdesign.internal;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import vn.exampractice.examdesign.dto.Difficulty;
import vn.exampractice.examdesign.dto.QuestionType;

/**
 * Body của {@code POST /api/design/exams/{id}/auto-pick}: các quy tắc của ma trận đề (ADR-0035).
 *
 * @param rules              chạy lần lượt; câu quy tắc trước đã bốc thì quy tắc sau không bốc lại
 * @param excludeQuestionIds câu đang có trong đề trên màn soạn (có thể chưa lưu), để không bốc trùng; bỏ trống là
 *                           không loại câu nào
 */
record AutoPickRequest(
        @NotEmpty(message = "Phải có ít nhất 1 quy tắc")
        @Size(max = MAX_RULES, message = "Tối đa 20 quy tắc")
        List<@NotNull(message = "Không được để trống") @Valid Rule> rules,

        @Size(max = Exam.MAX_QUESTIONS, message = "Tối đa 100 câu")
        List<@NotNull(message = "Không được để trống") Long> excludeQuestionIds) {

    static final int MAX_RULES = 20;

    /**
     * Một ô của ma trận: bốc {@code count} câu của chuyên đề, mức độ, loại câu đã chọn.
     *
     * @param difficulty bỏ trống là mọi mức độ
     * @param type       bỏ trống là mọi loại câu
     */
    record Rule(
            @NotNull(message = "Chọn chuyên đề")
            Long topicId,

            Difficulty difficulty,

            QuestionType type,

            @NotNull(message = "Không được để trống")
            @Min(value = 1, message = "Ít nhất 1 câu")
            @Max(value = Exam.MAX_QUESTIONS, message = "Tối đa 100 câu")
            Integer count) {
    }

    /** Câu bốc thêm cộng câu đang có không được vượt số câu tối đa của một đề. */
    @AssertTrue(message = "Đề có tối đa 100 câu")
    boolean isWithinExamLimit() {
        if (rules == null) {
            return true;
        }
        int picked = rules.stream().mapToInt(rule -> rule == null || rule.count() == null ? 0 : rule.count()).sum();
        int existing = excludeQuestionIds == null ? 0 : excludeQuestionIds.size();
        return picked + existing <= Exam.MAX_QUESTIONS;
    }
}
