package vn.exampractice.examination.internal;

import java.time.Instant;
import java.util.List;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Đáp án học sinh trả lời cho một câu (bảng {@code exam_answer}). Mỗi câu một dòng; đổi đáp án là sửa
 * dòng cũ. Có đúng một trong ba: lựa chọn (câu trắc nghiệm), các lựa chọn (câu nhiều đáp án, ADR-0033) hoặc text
 * (câu trả lời ngắn, ADR-0025).
 *
 * <p>Là thực thể con của {@link Attempt} (README 6.8): không có repository riêng, chỉ thay đổi qua
 * {@link Attempt#saveAnswer}, {@link Attempt#saveMultipleAnswer} và {@link Attempt#saveTextAnswer}.
 */
@Entity
@Table(name = "exam_answer")
class Answer {

    static final int MAX_TEXT_LENGTH = 200;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** ID của {@link SessionQuestion} trong bản chụp đề của kỳ thi. */
    @Column(name = "session_question_id", nullable = false, updatable = false)
    private Long sessionQuestionId;

    /** Vị trí lựa chọn học sinh chọn, bắt đầu từ 0; chỉ có với câu trắc nghiệm một đáp án. */
    @Column(name = "selected_option")
    private Short selectedOption;

    /** Các vị trí học sinh chọn, không rỗng, đã sắp xếp; chỉ có với câu trắc nghiệm nhiều đáp án. */
    @Convert(converter = SessionOptionIndexesConverter.class)
    @Column(name = "selected_options_json", columnDefinition = "TEXT")
    private List<Integer> selectedOptions;

    /** Đáp án học sinh gõ, đã bỏ khoảng trắng hai đầu; rỗng với câu trắc nghiệm. */
    @Column(name = "text_answer", length = MAX_TEXT_LENGTH)
    private String textAnswer;

    @Column(name = "saved_at", nullable = false)
    private Instant savedAt;

    /** Chỉ dành cho JPA. */
    protected Answer() {
    }

    private Answer(Long sessionQuestionId) {
        this.sessionQuestionId = Objects.requireNonNull(sessionQuestionId, "sessionQuestionId");
    }

    static Answer choice(Long sessionQuestionId, int selectedOption, Instant now) {
        Answer answer = new Answer(sessionQuestionId);
        answer.change(selectedOption, now);
        return answer;
    }

    static Answer choices(Long sessionQuestionId, List<Integer> selectedOptions, int optionCount, Instant now) {
        Answer answer = new Answer(sessionQuestionId);
        answer.changeOptions(selectedOptions, optionCount, now);
        return answer;
    }

    static Answer text(Long sessionQuestionId, String textAnswer, Instant now) {
        Answer answer = new Answer(sessionQuestionId);
        answer.changeText(textAnswer, now);
        return answer;
    }

    void change(int selectedOption, Instant now) {
        if (selectedOption < 0) {
            throw new IllegalArgumentException("selectedOption must not be negative");
        }
        this.selectedOption = (short) selectedOption;
        this.selectedOptions = null;
        this.textAnswer = null;
        this.savedAt = Objects.requireNonNull(now, "now");
    }

    /** @param selectedOptions không rỗng; xóa đáp án là bỏ cả dòng ({@link Attempt#saveMultipleAnswer}) */
    void changeOptions(List<Integer> selectedOptions, int optionCount, Instant now) {
        this.selectedOptions = SessionQuestion.sortedIndexes(selectedOptions, optionCount);
        this.selectedOption = null;
        this.textAnswer = null;
        this.savedAt = Objects.requireNonNull(now, "now");
    }

    /** @param textAnswer không rỗng; xóa đáp án là bỏ cả dòng ({@link Attempt#saveTextAnswer}) */
    void changeText(String textAnswer, Instant now) {
        if (textAnswer == null || textAnswer.isBlank()) {
            throw new IllegalArgumentException("textAnswer must not be blank");
        }
        String trimmed = textAnswer.strip();
        if (trimmed.length() > MAX_TEXT_LENGTH) {
            throw new IllegalArgumentException("textAnswer must be at most " + MAX_TEXT_LENGTH + " characters");
        }
        this.textAnswer = trimmed;
        this.selectedOption = null;
        this.selectedOptions = null;
        this.savedAt = Objects.requireNonNull(now, "now");
    }

    Long getSessionQuestionId() {
        return sessionQuestionId;
    }

    /** Chỉ có với câu trắc nghiệm một đáp án. */
    Integer getSelectedOption() {
        return selectedOption == null ? null : selectedOption.intValue();
    }

    /** Chỉ có với câu trắc nghiệm nhiều đáp án. */
    List<Integer> getSelectedOptions() {
        return selectedOptions;
    }

    /** Chỉ có với câu trả lời ngắn. */
    String getTextAnswer() {
        return textAnswer;
    }

    Instant getSavedAt() {
        return savedAt;
    }
}
