package vn.exampractice.examination.internal;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;
import java.util.TreeSet;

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
 * {@link ExamSession#open}. Đáp án đúng ({@code correctOption} của câu trắc nghiệm, {@code correctOptions} của câu
 * nhiều đáp án, ADR-0033, {@code correctFlags} của câu đúng sai, ADR-0034, {@code acceptedAnswers} của câu trả lời
 * ngắn, ADR-0025) chỉ dùng để chấm, không gửi xuống trình duyệt học sinh khi đang làm bài.
 *
 * <p>Câu đúng sai lưu 4 ý ở {@code options}; các ý không bao giờ bị đảo ({@link #shufflesOptions()}).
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

    /** Vị trí đáp án đúng trong {@link #options}, bắt đầu từ 0; chỉ có với câu trắc nghiệm một đáp án. */
    @Column(name = "correct_option")
    private Short correctOption;

    /** Các vị trí đáp án đúng, đã sắp xếp; chỉ có với câu trắc nghiệm nhiều đáp án (ADR-0033). */
    @Convert(converter = SessionOptionIndexesConverter.class)
    @Column(name = "correct_options_json", columnDefinition = "TEXT")
    private List<Integer> correctOptions;

    /** Đúng sai của 4 ý, theo thứ tự ý; chỉ có với câu trắc nghiệm đúng sai (ADR-0034). */
    @Convert(converter = SessionTrueFalseConverter.class)
    @Column(name = "correct_flags_json", columnDefinition = "TEXT")
    private List<Boolean> correctFlags;

    /** Các đáp án chấp nhận được của câu trả lời ngắn; rỗng với câu trắc nghiệm. */
    @Convert(converter = SessionOptionsConverter.class)
    @Column(name = "accepted_answers_json", columnDefinition = "TEXT")
    private List<String> acceptedAnswers;

    /** Trọng số điểm của câu, chép từ đề lúc mở kỳ thi, không đổi (ADR-0034). */
    @Column(nullable = false, updatable = false)
    private int weight;

    /**
     * Key ảnh của từng lựa chọn chép từ câu gốc (ADR-0036), theo thứ tự gốc của {@link #options}; rỗng nếu không lựa
     * chọn nào có hình.
     */
    @Convert(converter = SessionOptionImageKeysConverter.class)
    @Column(name = "option_image_keys_json", updatable = false, columnDefinition = "TEXT")
    private List<String> optionImageKeys;

    /** Key ảnh chép từ câu gốc (ADR-0023); rỗng nếu không có ảnh. */
    @Column(name = "image_key", updatable = false, length = 64)
    private String imageKey;

    /** Lời giải / giải thích đáp án (chép từ câu gốc lúc mở, giáo viên sửa được sau mà không chấm lại). */
    @Column(columnDefinition = "TEXT")
    private String explanation;

    /** Đáp án đúng lúc chụp đề, để biết câu còn khác bản gốc không (ADR-0027); rỗng với câu trả lời ngắn. */
    @Column(name = "original_correct_option", updatable = false)
    private Short originalCorrectOption;

    /** Các vị trí đáp án đúng lúc chụp đề; chỉ có với câu trắc nghiệm nhiều đáp án. */
    @Convert(converter = SessionOptionIndexesConverter.class)
    @Column(name = "original_correct_options_json", updatable = false, columnDefinition = "TEXT")
    private List<Integer> originalCorrectOptions;

    /** Đúng sai của 4 ý lúc chụp đề; chỉ có với câu trắc nghiệm đúng sai. */
    @Convert(converter = SessionTrueFalseConverter.class)
    @Column(name = "original_correct_flags_json", updatable = false, columnDefinition = "TEXT")
    private List<Boolean> originalCorrectFlags;

    /** Các đáp án chấp nhận được lúc chụp đề; rỗng với câu trắc nghiệm. */
    @Convert(converter = SessionOptionsConverter.class)
    @Column(name = "original_accepted_answers_json", updatable = false, columnDefinition = "TEXT")
    private List<String> originalAcceptedAnswers;

    /** ID chuyên đề trong {@code design_topic} lúc mở kỳ thi, chỉ để gom nhóm (ADR-0035); rỗng nếu chưa phân loại. */
    @Column(name = "topic_id", updatable = false)
    private Long topicId;

    /** Tên chuyên đề lúc mở kỳ thi, không đổi khi giáo viên đổi tên chuyên đề sau đó. */
    @Column(name = "topic_name", updatable = false, length = 100)
    private String topicName;

    /** Tên môn chứa chuyên đề lúc mở kỳ thi. */
    @Column(name = "subject_name", updatable = false, length = 100)
    private String subjectName;

    /** Mức độ lúc mở kỳ thi; rỗng nếu chưa phân loại. */
    @Enumerated(EnumType.STRING)
    @Column(updatable = false, length = 20)
    private Difficulty difficulty;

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
        } else if (type == QuestionType.MULTIPLE_CHOICE) {
            this.options = List.copyOf(snapshot.options());
            if (snapshot.correctOptions() == null) {
                throw new IllegalArgumentException("a multiple choice question needs correct options");
            }
            this.correctOptions = sortedIndexes(snapshot.correctOptions(), options.size());
            this.originalCorrectOptions = correctOptions;
        } else if (type == QuestionType.TRUE_FALSE) {
            this.options = List.copyOf(snapshot.options());
            if (options.size() != Grading.TRUE_FALSE_STATEMENTS) {
                throw new IllegalArgumentException("a true/false question has exactly 4 statements");
            }
            this.correctFlags = requireFlags(snapshot.correctFlags());
            this.originalCorrectFlags = correctFlags;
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
        if (snapshot.weight() < 1) {
            throw new IllegalArgumentException("weight must be at least 1");
        }
        this.weight = snapshot.weight();
        this.position = snapshot.position();
        this.sourceQuestionId = Objects.requireNonNull(snapshot.sourceQuestionId(), "sourceQuestionId");
        this.content = Objects.requireNonNull(snapshot.content(), "content");
        this.imageKey = snapshot.imageKey();
        this.optionImageKeys = optionImageKeysOf(snapshot);
        this.explanation = normalizeExplanation(snapshot.explanation());
        this.topicId = snapshot.topicId();
        this.topicName = snapshot.topicName();
        this.subjectName = snapshot.subjectName();
        this.difficulty = snapshot.difficulty();
    }

    /** Đáp án đúng của câu, để chấm và để so khi trả kết quả. Câu đã hủy thì mọi đáp án đều đúng. */
    Grading.AnswerKey answerKey() {
        Grading.AnswerKey key = switch (type) {
            case SINGLE_CHOICE -> Grading.AnswerKey.choice(correctOption);
            case MULTIPLE_CHOICE -> Grading.AnswerKey.choices(correctOptions);
            case TRUE_FALSE -> Grading.AnswerKey.flags(correctFlags);
            case SHORT_ANSWER -> Grading.AnswerKey.text(acceptedAnswers);
        };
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

    /** Đổi các đáp án đúng của câu trắc nghiệm nhiều đáp án (ADR-0027, ADR-0033). */
    void changeCorrectOptions(List<Integer> correctOptions, Instant now) {
        if (type != QuestionType.MULTIPLE_CHOICE) {
            throw new IllegalStateException("Question " + id + " is not a multiple choice question");
        }
        this.correctOptions = sortedIndexes(correctOptions, options.size());
        this.adjustedAt = Objects.requireNonNull(now, "now");
    }

    /** Đổi đúng sai của 4 ý của câu trắc nghiệm đúng sai (ADR-0027, ADR-0034). */
    void changeCorrectFlags(List<Boolean> correctFlags, Instant now) {
        if (type != QuestionType.TRUE_FALSE) {
            throw new IllegalStateException("Question " + id + " is not a true/false question");
        }
        this.correctFlags = requireFlags(correctFlags);
        this.adjustedAt = Objects.requireNonNull(now, "now");
    }

    /** Đáp án đúng của câu đúng sai: đủ 4 ý, mỗi ý {@code true} hoặc {@code false}. */
    private static List<Boolean> requireFlags(List<Boolean> flags) {
        if (flags == null || flags.size() != Grading.TRUE_FALSE_STATEMENTS
                || flags.stream().anyMatch(Objects::isNull)) {
            throw new IllegalArgumentException("correctFlags must have 4 true/false values");
        }
        return List.copyOf(flags);
    }

    /**
     * Các vị trí bỏ trùng và sắp xếp, ví dụ {@code [2, 0, 2]} thành {@code [0, 2]}. Phải có ít nhất một vị trí và mọi
     * vị trí nằm trong các lựa chọn.
     */
    static List<Integer> sortedIndexes(List<Integer> indexes, int optionCount) {
        Objects.requireNonNull(indexes, "indexes");
        TreeSet<Integer> sorted = new TreeSet<>();
        for (Integer index : indexes) {
            if (index == null || index < 0 || index >= optionCount) {
                throw new IllegalArgumentException("option index must point to an option");
            }
            sorted.add(index);
        }
        if (sorted.isEmpty()) {
            throw new IllegalArgumentException("option indexes must not be empty");
        }
        return List.copyOf(sorted);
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

    /**
     * Lựa chọn của câu có được đảo khi kỳ thi bật đảo đáp án không: chỉ câu trắc nghiệm một và nhiều đáp án. Câu đúng
     * sai giữ nguyên thứ tự 4 ý (ADR-0034), câu trả lời ngắn không có lựa chọn.
     */
    boolean shufflesOptions() {
        return type == QuestionType.SINGLE_CHOICE || type == QuestionType.MULTIPLE_CHOICE;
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

    /** Key ảnh của từng lựa chọn theo thứ tự gốc; {@code null} nếu không lựa chọn nào có hình (ADR-0036). */
    List<String> getOptionImageKeys() {
        return optionImageKeys;
    }

    /** Mảng key ảnh phải dài bằng các lựa chọn; câu không có lựa chọn hoặc không có hình nào thì {@code null}. */
    private List<String> optionImageKeysOf(ExamSession.SnapshotQuestion snapshot) {
        List<String> keys = snapshot.optionImageKeys();
        if (keys == null || options == null || options.isEmpty() || keys.stream().allMatch(Objects::isNull)) {
            return null;
        }
        if (keys.size() != options.size()) {
            throw new IllegalArgumentException("optionImageKeys must have one entry per option");
        }
        return Collections.unmodifiableList(new ArrayList<>(keys));
    }

    String getImageKey() {
        return imageKey;
    }

    String getExplanation() {
        return explanation;
    }

    /** Chỉ có với câu trắc nghiệm một đáp án. */
    Integer getCorrectOption() {
        return correctOption == null ? null : correctOption.intValue();
    }

    /** Chỉ có với câu trắc nghiệm nhiều đáp án. */
    List<Integer> getCorrectOptions() {
        return correctOptions;
    }

    /** Chỉ có với câu trắc nghiệm đúng sai. */
    List<Boolean> getCorrectFlags() {
        return correctFlags;
    }

    int getWeight() {
        return weight;
    }

    /** Chỉ có với câu trả lời ngắn. */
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
                || !Objects.equals(correctOptions, originalCorrectOptions)
                || !Objects.equals(correctFlags, originalCorrectFlags)
                || !Objects.equals(acceptedAnswers, originalAcceptedAnswers);
    }

    /** Rỗng nếu chưa điều chỉnh. */
    Instant getAdjustedAt() {
        return adjustedAt;
    }

    Long getTopicId() {
        return topicId;
    }

    String getTopicName() {
        return topicName;
    }

    String getSubjectName() {
        return subjectName;
    }

    Difficulty getDifficulty() {
        return difficulty;
    }
}
