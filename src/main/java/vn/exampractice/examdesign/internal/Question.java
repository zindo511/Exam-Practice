package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.ArrayList;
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
import vn.exampractice.examdesign.dto.QuestionType;
import vn.exampractice.shared.text.ShortAnswer;

/**
 * Câu hỏi trong bảng {@code design_question} (database.md mục 4), một trong hai loại (ADR-0025):
 * <ul>
 *   <li>trắc nghiệm: nhiều lựa chọn, đúng một đáp án ({@code correctOption});</li>
 *   <li>trả lời ngắn: không có lựa chọn, đúng khi khớp một trong {@code acceptedAnswers}.</li>
 * </ul>
 *
 * <p>Trạng thái theo state-machines.md mục 3: đang dùng khi {@code archivedAt} rỗng, đã lưu trữ
 * (xóa mềm) khi có giá trị. Câu đã lưu trữ không sửa được và không lưu trữ lại.
 *
 * <p>{@code teacherId} là ID của {@code identity_user}, chỉ lưu số, không có foreign key
 * (ADR-0007).
 *
 * <p>Định dạng đầu vào đã được kiểm tra ở DTO request; các luật ở đây giữ cho entity không bao giờ
 * ở trạng thái sai, dù được gọi từ đâu.
 */
@Entity
@Table(name = "design_question")
class Question {

    static final int MIN_OPTIONS = 2;
    static final int MAX_OPTIONS = 6;
    static final int MAX_ACCEPTED_ANSWERS = 10;
    static final int MAX_ANSWER_LENGTH = 200;
    static final int MAX_EXPLANATION_LENGTH = 4000;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "teacher_id", nullable = false, updatable = false)
    private Long teacherId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private QuestionType type;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Convert(converter = QuestionOptionsConverter.class)
    @Column(name = "options_json", nullable = false, columnDefinition = "TEXT")
    private List<String> options;

    /** Vị trí đáp án đúng trong {@link #options}, bắt đầu từ 0; rỗng với câu trả lời ngắn. */
    @Column(name = "correct_option")
    private Short correctOption;

    /** Các đáp án chấp nhận được của câu trả lời ngắn; rỗng với câu trắc nghiệm. */
    @Convert(converter = QuestionOptionsConverter.class)
    @Column(name = "accepted_answers_json", columnDefinition = "TEXT")
    private List<String> acceptedAnswers;

    /** Key ảnh đi kèm câu (ADR-0023); rỗng nếu không có ảnh. */
    @Column(name = "image_key", length = 64)
    private String imageKey;

    /** Lời giải / giải thích đáp án (không bắt buộc, hỗ trợ LaTeX); rỗng nếu chưa có. */
    @Column(columnDefinition = "TEXT")
    private String explanation;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "archived_at")
    private Instant archivedAt;

    /** Chỉ dành cho JPA. */
    protected Question() {
    }

    private Question(Long teacherId, Instant now) {
        this.teacherId = teacherId;
        this.createdAt = now;
    }

    /**
     * Tạo câu trắc nghiệm mới của một giáo viên.
     *
     * @param now thời điểm tạo, truyền vào để test kiểm soát được thời gian
     */
    static Question create(Long teacherId, String content, List<String> options, int correctOption, Instant now) {
        Question question = newQuestion(teacherId, now);
        question.applyChoice(content, options, correctOption, now);
        return question;
    }

    /** Tạo câu trả lời ngắn mới của một giáo viên. */
    static Question createShortAnswer(Long teacherId, String content, List<String> acceptedAnswers, Instant now) {
        Question question = newQuestion(teacherId, now);
        question.applyShortAnswer(content, acceptedAnswers, now);
        return question;
    }

    private static Question newQuestion(Long teacherId, Instant now) {
        Objects.requireNonNull(teacherId, "teacherId");
        Objects.requireNonNull(now, "now");
        return new Question(teacherId, now);
    }

    /** Sửa toàn bộ nội dung, câu thành câu trắc nghiệm (đổi được loại câu khi sửa). */
    void update(String content, List<String> options, int correctOption, Instant now) {
        requireActive();
        applyChoice(content, options, correctOption, Objects.requireNonNull(now, "now"));
    }

    /** Sửa toàn bộ nội dung, câu thành câu trả lời ngắn. */
    void updateShortAnswer(String content, List<String> acceptedAnswers, Instant now) {
        requireActive();
        applyShortAnswer(content, acceptedAnswers, Objects.requireNonNull(now, "now"));
    }

    /**
     * Gắn, đổi hoặc bỏ ảnh của câu. Key có hợp lệ và file có tồn tại không do service kiểm tra qua
     * {@code FileStorage} trước khi gọi.
     *
     * @param imageKey {@code null} là bỏ ảnh
     */
    void changeImage(String imageKey, Instant now) {
        requireActive();
        this.imageKey = imageKey;
        this.updatedAt = Objects.requireNonNull(now, "now");
    }

    /**
     * Thêm, sửa hoặc xóa lời giải của câu. Chuỗi rỗng hoặc toàn khoảng trắng lưu thành {@code null}.
     */
    void changeExplanation(String explanation, Instant now) {
        requireActive();
        if (explanation == null || explanation.isBlank()) {
            this.explanation = null;
        } else {
            String trimmed = explanation.trim();
            if (trimmed.length() > MAX_EXPLANATION_LENGTH) {
                throw new IllegalArgumentException(
                        "explanation must be at most " + MAX_EXPLANATION_LENGTH + " characters");
            }
            this.explanation = trimmed;
        }
        this.updatedAt = Objects.requireNonNull(now, "now");
    }

    /**
     * Lưu trữ (xóa mềm). Việc kiểm tra "câu đang nằm trong một đề chưa lưu trữ" cần dữ liệu của
     * đề, nên nằm ở service.
     */
    void archive(Instant now) {
        requireActive();
        this.archivedAt = Objects.requireNonNull(now, "now");
    }

    boolean isArchived() {
        return archivedAt != null;
    }

    boolean isOwnedBy(Long teacherId) {
        return this.teacherId.equals(teacherId);
    }

    private void applyChoice(String content, List<String> options, int correctOption, Instant now) {
        String trimmedContent = requireText(content, "content").trim();
        List<String> trimmedOptions = trimOptions(options);
        if (correctOption < 0 || correctOption >= trimmedOptions.size()) {
            throw new IllegalArgumentException("correctOption must be between 0 and " + (trimmedOptions.size() - 1));
        }
        this.type = QuestionType.SINGLE_CHOICE;
        this.content = trimmedContent;
        this.options = trimmedOptions;
        this.correctOption = (short) correctOption;
        this.acceptedAnswers = null;
        this.updatedAt = now;
    }

    private void applyShortAnswer(String content, List<String> acceptedAnswers, Instant now) {
        String trimmedContent = requireText(content, "content").trim();
        List<String> answers = distinctAnswers(acceptedAnswers);
        this.type = QuestionType.SHORT_ANSWER;
        this.content = trimmedContent;
        this.options = List.of();
        this.correctOption = null;
        this.acceptedAnswers = answers;
        this.updatedAt = now;
    }

    /**
     * Bỏ khoảng trắng hai đầu và bỏ đáp án trùng theo quy tắc chấm ({@link ShortAnswer}), giữ cách viết của lần
     * xuất hiện đầu. Ví dụ {@code ["Hà Nội", "hà nội "]} còn {@code ["Hà Nội"]}.
     */
    private static List<String> distinctAnswers(List<String> acceptedAnswers) {
        Objects.requireNonNull(acceptedAnswers, "acceptedAnswers");
        List<String> distinct = new ArrayList<>();
        for (String answer : acceptedAnswers) {
            String trimmed = requireText(answer, "acceptedAnswer").trim();
            if (ShortAnswer.normalize(trimmed).isEmpty()) {
                throw new IllegalArgumentException("acceptedAnswer must contain more than punctuation");
            }
            if (trimmed.length() > MAX_ANSWER_LENGTH) {
                throw new IllegalArgumentException("acceptedAnswer must be at most " + MAX_ANSWER_LENGTH + " characters");
            }
            if (distinct.stream().noneMatch(kept -> ShortAnswer.matches(kept, trimmed))) {
                distinct.add(trimmed);
            }
        }
        if (distinct.isEmpty() || distinct.size() > MAX_ACCEPTED_ANSWERS) {
            throw new IllegalArgumentException(
                    "acceptedAnswers must have between 1 and " + MAX_ACCEPTED_ANSWERS + " items");
        }
        return List.copyOf(distinct);
    }

    private static List<String> trimOptions(List<String> options) {
        Objects.requireNonNull(options, "options");
        if (options.size() < MIN_OPTIONS || options.size() > MAX_OPTIONS) {
            throw new IllegalArgumentException(
                    "options must have between " + MIN_OPTIONS + " and " + MAX_OPTIONS + " items");
        }
        return options.stream()
                .map(option -> requireText(option, "option").trim())
                .toList();
    }

    private void requireActive() {
        if (isArchived()) {
            throw new IllegalStateException("Question " + id + " is archived");
        }
    }

    private static String requireText(String value, String name) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(name + " must not be blank");
        }
        return value;
    }

    Long getId() {
        return id;
    }

    Long getTeacherId() {
        return teacherId;
    }

    QuestionType getType() {
        return type;
    }

    String getContent() {
        return content;
    }

    /** Danh sách không sửa được; rỗng với câu trả lời ngắn. */
    List<String> getOptions() {
        return options;
    }

    /** Rỗng với câu trả lời ngắn. */
    Integer getCorrectOption() {
        return correctOption == null ? null : correctOption.intValue();
    }

    /** Danh sách không sửa được; rỗng ({@code null}) với câu trắc nghiệm. */
    List<String> getAcceptedAnswers() {
        return acceptedAnswers;
    }

    String getImageKey() {
        return imageKey;
    }

    String getExplanation() {
        return explanation;
    }

    Instant getCreatedAt() {
        return createdAt;
    }

    Instant getUpdatedAt() {
        return updatedAt;
    }

    Instant getArchivedAt() {
        return archivedAt;
    }
}
