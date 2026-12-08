package vn.exampractice.examination.internal;

import java.time.Instant;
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
 * lúc mở kỳ thi; sửa câu hỏi gốc bên examdesign không ảnh hưởng tới bản này. Nội dung, lựa chọn và hình
 * không bao giờ đổi; chỉ đáp án đúng và cờ hủy câu đổi được, khi giáo viên điều chỉnh (ADR-0027).
 *
 * <p>Là thực thể con của {@link ExamSession} (README 6.8): chỉ được tạo trong
 * {@link ExamSession#open}. Đáp án đúng ({@code correctOption} của câu trắc nghiệm, {@code acceptedAnswers}
 * của câu trả lời ngắn, ADR-0025) chỉ dùng để chấm, không gửi xuống trình duyệt học sinh khi đang làm bài.
 */
@Entity
@Table(name = "exam_session_question")
class SessionQuestion {

    static final int MAX_EXPLANATION_LENGTH = 4000;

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
    @Column(name = "correct_option")
    private Short correctOption;

    /** Các đáp án chấp nhận được của câu trả lời ngắn; rỗng với câu trắc nghiệm. */
    @Convert(converter = SessionOptionsConverter.class)
    @Column(name = "accepted_answers_json", columnDefinition = "TEXT")
    private List<String> acceptedAnswers;

    /** Key ảnh chép từ câu gốc (ADR-0023); rỗng nếu không có ảnh. */
    @Column(name = "image_key", updatable = false, length = 64)
    private String imageKey;

    /** Lời giải / giải thích đáp án (chép từ câu gốc lúc mở, giáo viên sửa được sau mà không chấm lại). */
    @Column(columnDefinition = "TEXT")
    private String explanation;

    /** Đáp án đúng lúc chụp đề, để biết câu còn khác bản gốc không (ADR-0027); rỗng với câu trả lời ngắn. */
    @Column(name = "original_correct_option", updatable = false)
    private Short originalCorrectOption;

    /** Các đáp án chấp nhận được lúc chụp đề; rỗng với câu trắc nghiệm. */
    @Convert(converter = SessionOptionsConverter.class)
    @Column(name = "original_accepted_answers_json", updatable = false, columnDefinition = "TEXT")
    private List<String> originalAcceptedAnswers;

    /** Câu đã hủy được tính đúng cho mọi bài (ADR-0027). */
    @Column(nullable = false)
    private boolean voided;

    /**
     * Lần cuối giáo viên sửa đáp án, hủy hoặc bỏ hủy câu; rỗng nếu chưa đụng tới. Câu có đang khác bản gốc không thì
     * xem {@link #isAdjusted()}: hủy rồi bỏ hủy vẫn có giờ ở đây nhưng không còn là đã điều chỉnh.
     */
    @Column(name = "adjusted_at")
    private Instant adjustedAt;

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
            this.originalAcceptedAnswers = acceptedAnswers;
        } else {
            List<String> options = List.copyOf(snapshot.options());
            Integer correct = snapshot.correctOption();
            if (correct == null || correct < 0 || correct >= options.size()) {
                throw new IllegalArgumentException("correctOption must point to an option");
            }
            this.options = options;
            this.correctOption = correct.shortValue();
            this.originalCorrectOption = correctOption;
        }
        this.position = snapshot.position();
        this.sourceQuestionId = Objects.requireNonNull(snapshot.sourceQuestionId(), "sourceQuestionId");
        this.content = Objects.requireNonNull(snapshot.content(), "content");
        this.imageKey = snapshot.imageKey();
        this.explanation = normalizeExplanation(snapshot.explanation());
    }

    /** Đáp án đúng của câu, để chấm và để so khi trả kết quả. Câu đã hủy thì mọi đáp án đều đúng. */
    Grading.AnswerKey answerKey() {
        Grading.AnswerKey key = type == QuestionType.SHORT_ANSWER
                ? Grading.AnswerKey.text(acceptedAnswers)
                : Grading.AnswerKey.choice(correctOption);
        return voided ? key.asVoided() : key;
    }

    /** Đổi đáp án đúng của câu trắc nghiệm (ADR-0027). Loại câu và phạm vi lựa chọn do service kiểm tra trước. */
    void changeCorrectOption(int correctOption, Instant now) {
        if (type != QuestionType.SINGLE_CHOICE) {
            throw new IllegalStateException("Question " + id + " is not a single choice question");
        }
        if (correctOption < 0 || correctOption >= options.size()) {
            throw new IllegalArgumentException("correctOption must point to an option");
        }
        this.correctOption = (short) correctOption;
        this.adjustedAt = Objects.requireNonNull(now, "now");
    }

    /** Đổi các đáp án chấp nhận được của câu trả lời ngắn (ADR-0027). */
    void changeAcceptedAnswers(List<String> acceptedAnswers, Instant now) {
        if (type != QuestionType.SHORT_ANSWER) {
            throw new IllegalStateException("Question " + id + " is not a short answer question");
        }
        if (acceptedAnswers == null || acceptedAnswers.isEmpty()) {
            throw new IllegalArgumentException("a short answer question needs accepted answers");
        }
        this.acceptedAnswers = acceptedAnswers.stream().map(String::strip).toList();
        this.adjustedAt = Objects.requireNonNull(now, "now");
    }

    /** Hủy câu, hoặc bỏ hủy khi bấm nhầm (ADR-0027). */
    void changeVoided(boolean voided, Instant now) {
        this.voided = voided;
        this.adjustedAt = Objects.requireNonNull(now, "now");
    }

    /**
     * Bổ sung, sửa hoặc xóa lời giải trong bản chụp đề của kỳ thi. Không đổi điểm nên không chấm lại và không
     * đánh dấu câu là đã điều chỉnh điểm.
     */
    void changeExplanation(String explanation) {
        this.explanation = normalizeExplanation(explanation);
    }

    private static String normalizeExplanation(String explanation) {
        if (explanation == null || explanation.isBlank()) {
            return null;
        }
        String trimmed = explanation.trim();
        if (trimmed.length() > MAX_EXPLANATION_LENGTH) {
            throw new IllegalArgumentException("explanation must be at most " + MAX_EXPLANATION_LENGTH + " characters");
        }
        return trimmed;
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

    String getExplanation() {
        return explanation;
    }

    /** Rỗng với câu trả lời ngắn. */
    Integer getCorrectOption() {
        return correctOption == null ? null : correctOption.intValue();
    }

    /** Rỗng với câu trắc nghiệm. */
    List<String> getAcceptedAnswers() {
        return acceptedAnswers;
    }

    boolean isVoided() {
        return voided;
    }

    /**
     * Câu đang khác bản chụp đề: bị hủy, hoặc đáp án khác đáp án gốc. Dùng để báo học sinh điểm đã được chấm lại;
     * hủy rồi bỏ hủy, hay đổi đáp án rồi đổi lại như cũ, thì không còn là đã điều chỉnh.
     */
    boolean isAdjusted() {
        return voided
                || !Objects.equals(correctOption, originalCorrectOption)
                || !Objects.equals(acceptedAnswers, originalAcceptedAnswers);
    }

    /** Rỗng nếu chưa điều chỉnh. */
    Instant getAdjustedAt() {
        return adjustedAt;
    }
}
