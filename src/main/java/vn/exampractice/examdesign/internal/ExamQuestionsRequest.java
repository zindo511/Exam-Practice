package vn.exampractice.examdesign.internal;

import java.util.HashSet;
import java.util.List;
import java.util.Objects;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Body của {@code PUT /api/design/exams/{id}/questions}: toàn bộ danh sách câu mới của đề, mỗi câu kèm trọng số
 * điểm (ADR-0034). Thứ tự trong mảng là thứ tự câu; mảng rỗng là bỏ hết câu.
 */
record ExamQuestionsRequest(
        @NotNull(message = "Không được để trống")
        @Size(max = Exam.MAX_QUESTIONS, message = "Tối đa 100 câu")
        List<@NotNull(message = "Không được để trống") @Valid Item> questions) {

    /**
     * Một câu trong đề.
     *
     * @param weight trọng số điểm, từ 1 đến 100; bỏ trống là 1
     */
    record Item(
            @NotNull(message = "ID câu hỏi không được để trống")
            Long questionId,

            @Min(value = 1, message = "Trọng số phải từ 1 đến 100")
            @Max(value = ExamQuestion.MAX_WEIGHT, message = "Trọng số phải từ 1 đến 100")
            Integer weight) {

        int effectiveWeight() {
            return weight == null ? 1 : weight;
        }
    }

    /** Một câu không xuất hiện hai lần trong đề. Danh sách trống hoặc có phần tử rỗng thì để lỗi khác báo. */
    @AssertTrue(message = "Một câu hỏi không được xuất hiện hai lần trong đề")
    boolean isWithoutDuplicates() {
        if (questions == null || questions.stream().anyMatch(item -> item == null || item.questionId() == null)) {
            return true;
        }
        return new HashSet<>(questionIds()).size() == questions.size();
    }

    List<Long> questionIds() {
        return questions.stream().map(Item::questionId).filter(Objects::nonNull).toList();
    }

    List<Exam.QuestionEntry> entries() {
        return questions.stream()
                .map(item -> new Exam.QuestionEntry(item.questionId(), item.effectiveWeight()))
                .toList();
    }
}
