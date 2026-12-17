package vn.exampractice.examdesign.internal;

import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Một câu trong đề (bảng {@code design_exam_question}): vị trí, ID câu hỏi và trọng số điểm (ADR-0034). Trọng số
 * là số nguyên tương đối, không phải điểm thật: điểm bài quy về thang của kỳ thi.
 *
 * <p>Là thực thể con của {@link Exam} (README 6.8): không có repository riêng, chỉ được tạo trong
 * {@link Exam#replaceQuestions}. Cột {@code exam_id} do {@code @JoinColumn} phía Exam quản lý, nên
 * class này không có field trỏ ngược về đề.
 *
 * <p>{@code questionId} là ID của {@code design_question}, chỉ lưu số (ADR-0007).
 */
@Entity
@Table(name = "design_exam_question")
class ExamQuestion {

    static final int MAX_WEIGHT = 100;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Thứ tự câu trong đề, bắt đầu từ 1. */
    @Column(nullable = false)
    private int position;

    @Column(name = "question_id", nullable = false)
    private Long questionId;

    /** Trọng số điểm của câu trong đề, từ 1 đến {@link #MAX_WEIGHT}; câu cũ là 1 (ADR-0034). */
    @Column(nullable = false)
    private int weight;

    /** Chỉ dành cho JPA. */
    protected ExamQuestion() {
    }

    ExamQuestion(int position, Long questionId, int weight) {
        if (position < 1) {
            throw new IllegalArgumentException("position must be at least 1");
        }
        this.position = position;
        this.questionId = Objects.requireNonNull(questionId, "questionId");
        changeWeight(weight);
    }

    /** Đổi trọng số. Chỉ {@link Exam#replaceQuestions} gọi; gán lại đúng giá trị cũ thì Hibernate không sinh lệnh. */
    void changeWeight(int weight) {
        requireValidWeight(weight);
        this.weight = weight;
    }

    static void requireValidWeight(int weight) {
        if (weight < 1 || weight > MAX_WEIGHT) {
            throw new IllegalArgumentException("weight must be between 1 and " + MAX_WEIGHT);
        }
    }

    /**
     * Chuyển câu tới vị trí khác trong đề. Chỉ {@link Exam#replaceQuestions} gọi, nên vị trí luôn khớp
     * danh sách mới. Gán lại đúng giá trị cũ thì Hibernate không sinh lệnh nào.
     */
    void moveTo(int position) {
        if (position < 1) {
            throw new IllegalArgumentException("position must be at least 1");
        }
        this.position = position;
    }

    Long getId() {
        return id;
    }

    int getPosition() {
        return position;
    }

    Long getQuestionId() {
        return questionId;
    }

    int getWeight() {
        return weight;
    }
}
