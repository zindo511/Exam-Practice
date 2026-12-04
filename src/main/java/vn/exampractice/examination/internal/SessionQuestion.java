package vn.exampractice.examination.internal;

import java.util.List;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Một câu trong bản chụp đề của kỳ thi (bảng {@code exam_session_question}, ADR-0003). Chụp một lần
 * lúc mở kỳ thi và không đổi sau đó; sửa câu hỏi gốc bên examdesign không ảnh hưởng tới bản này.
 *
 * <p>Là thực thể con của {@link ExamSession} (README 6.8): chỉ được tạo trong
 * {@link ExamSession#open}. Đáp án đúng ({@code correctOption} của câu trắc nghiệm, {@code acceptedAnswers}
 * của câu trả lời ngắn, ADR-0025) chỉ dùng để chấm, không gửi xuống trình duyệt học sinh khi đang làm bài.
 */
@Entity
@Table(name = "exam_session_question")
class SessionQuestion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Thứ tự câu trong kỳ thi, bắt đầu từ 1. */
    @Column(nullable = false, updatable = false)
    private int position;

    /** ID câu hỏi gốc trong {@code design_question}, chỉ để truy vết (ADR-0007). */
    @Column(name = "source_question_id", nullable = false, updatable = false)
    private Long sourceQuestionId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false, length = 20)
    private QuestionType type;

    @Column(nullable = false, updatable = false, columnDefinition = "TEXT")
    private String content;

    /** Rỗng với câu trả lời ngắn. */
    @Convert(converter = SessionOptionsConverter.class)
    @Column(name = "options_json", nullable = false, updatable = false, columnDefinition = "TEXT")
    private List<String> options;

    /** Vị trí đáp án đúng trong {@link #options}, bắt đầu từ 0; rỗng với câu trả lời ngắn. */
    @Column(name = "correct_option", updatable = false)
    private Short correctOption;

    /** Các đáp án chấp nhận được của câu trả lời ngắn; rỗng với câu trắc nghiệm. */
    @Convert(converter = SessionOptionsConverter.class)
    @Column(name = "accepted_answers_json", updatable = false, columnDefinition = "TEXT")
    private List<String> acceptedAnswers;

    /** Key ảnh chép từ câu gốc (ADR-0023); rỗng nếu không có ảnh. */
    @Column(name = "image_key", updatable = false, length = 64)
    private String imageKey;

    /** Chỉ dành cho JPA. */
    protected SessionQuestion() {
    }

    SessionQuestion(ExamSession.SnapshotQuestion snapshot) {
        Objects.requireNonNull(snapshot, "snapshot");
        if (snapshot.position() < 1) {
            throw new IllegalArgumentException("position must be at least 1");
        }
        this.type = Objects.requireNonNull(snapshot.type(), "type");
        if (type == QuestionType.SHORT_ANSWER) {
            if (snapshot.acceptedAnswers() == null || snapshot.acceptedAnswers().isEmpty()) {
                throw new IllegalArgumentException("a short answer question needs accepted answers");
            }
            this.options = List.of();
            this.acceptedAnswers = List.copyOf(snapshot.acceptedAnswers());
        } else {
            List<String> options = List.copyOf(snapshot.options());
            Integer correct = snapshot.correctOption();
            if (correct == null || correct < 0 || correct >= options.size()) {
                throw new IllegalArgumentException("correctOption must point to an option");
            }
            this.options = options;
            this.correctOption = correct.shortValue();
        }
        this.position = snapshot.position();
        this.sourceQuestionId = Objects.requireNonNull(snapshot.sourceQuestionId(), "sourceQuestionId");
        this.content = Objects.requireNonNull(snapshot.content(), "content");
        this.imageKey = snapshot.imageKey();
    }

    /** Đáp án đúng của câu, để chấm và để so khi trả kết quả. */
    Grading.AnswerKey answerKey() {
        return type == QuestionType.SHORT_ANSWER
                ? Grading.AnswerKey.text(acceptedAnswers)
                : Grading.AnswerKey.choice(correctOption);
    }

    boolean isShortAnswer() {
        return type == QuestionType.SHORT_ANSWER;
    }

    Long getId() {
        return id;
    }

    int getPosition() {
        return position;
    }

    Long getSourceQuestionId() {
        return sourceQuestionId;
    }

    QuestionType getType() {
        return type;
    }

    String getContent() {
        return content;
    }

    List<String> getOptions() {
        return options;
    }

    String getImageKey() {
        return imageKey;
    }

    /** Rỗng với câu trả lời ngắn. */
    Integer getCorrectOption() {
        return correctOption == null ? null : correctOption.intValue();
    }

    /** Rỗng với câu trắc nghiệm. */
    List<String> getAcceptedAnswers() {
        return acceptedAnswers;
    }
}
