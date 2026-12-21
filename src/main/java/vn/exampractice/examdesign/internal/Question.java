package vn.exampractice.examdesign.internal;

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
import vn.exampractice.examdesign.dto.Difficulty;
import vn.exampractice.examdesign.dto.QuestionType;
import vn.exampractice.shared.text.ShortAnswer;

/**
 * Câu hỏi trong bảng {@code design_question} (database.md mục 4), một trong bốn loại (ADR-0025, ADR-0033,
 * ADR-0034):
 * <ul>
 *   <li>trắc nghiệm: nhiều lựa chọn, đúng một đáp án ({@code correctOption});</li>
 *   <li>trắc nghiệm nhiều đáp án: nhiều lựa chọn, một hoặc nhiều đáp án đúng ({@code correctOptions});</li>
 *   <li>trắc nghiệm đúng sai: đoạn dẫn ({@code content}) và đúng 4 ý ({@code options}), mỗi ý đúng hoặc sai
 *       ({@code correctFlags});</li>
 *   <li>trả lời ngắn: không có lựa chọn, đúng khi khớp một trong {@code acceptedAnswers}.</li>
 * </ul>
 *
 * <p>Trạng thái theo state-machines.md mục 3: đang dùng khi {@code archivedAt} rỗng, đã lưu trữ
 * (xóa mềm) khi có giá trị. Câu đã lưu trữ không sửa được và không lưu trữ lại.
 *
 * <p>{@code teacherId} là ID của {@code identity_user}, chỉ lưu số, không có foreign key
 * (ADR-0007).
 *
 * <p>Phân loại (ADR-0035): chuyên đề ({@code topicId}) và mức độ ({@code difficulty}) đều có thể rỗng, nghĩa là
 * chưa phân loại. Chuyên đề có thuộc giáo viên này không do service kiểm tra.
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
    /** Câu đúng sai luôn có đúng 4 ý, vì bảng điểm từng phần chỉ định nghĩa cho 4 ý (ADR-0034). */
    static final int TRUE_FALSE_STATEMENTS = 4;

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

    /**
     * Key ảnh của từng lựa chọn (ADR-0036), dài bằng {@link #options}, phần tử {@code null} là lựa chọn không có hình;
     * cả mảng rỗng là câu không có hình lựa chọn nào. Lựa chọn có hình thì được để trống chữ.
     */
    @Convert(converter = OptionImageKeysConverter.class)
    @Column(name = "option_image_keys_json", columnDefinition = "TEXT")
    private List<String> optionImageKeys;

    /** Vị trí đáp án đúng trong {@link #options}, bắt đầu từ 0; rỗng với câu trả lời ngắn. */
    @Column(name = "correct_option")
    private Short correctOption;

    /** Các vị trí đáp án đúng của câu nhiều đáp án, không trùng, đã sắp xếp; rỗng với hai loại câu kia. */
    @Convert(converter = OptionIndexesConverter.class)
    @Column(name = "correct_options_json", columnDefinition = "TEXT")
    private List<Integer> correctOptions;

    /** Ý nào đúng ({@code true}) hay sai ({@code false}) của câu đúng sai, theo thứ tự ý; rỗng với loại khác. */
    @Convert(converter = TrueFalseFlagsConverter.class)
    @Column(name = "correct_flags_json", columnDefinition = "TEXT")
    private List<Boolean> correctFlags;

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

    /** Chuyên đề trong {@code design_topic}; rỗng là chưa phân loại (ADR-0035). */
    @Column(name = "topic_id")
    private Long topicId;

    /** Mức độ Biết, Hiểu, Vận dụng; rỗng là chưa phân loại (ADR-0035). */
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private Difficulty difficulty;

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
        return create(teacherId, content, options, null, correctOption, now);
    }

    /**
     * Tạo câu trắc nghiệm có hình ở lựa chọn (ADR-0036).
     *
     * @param optionImageKeys key ảnh từng lựa chọn, dài bằng {@code options}; {@code null} là không có hình nào
     */
    static Question create(Long teacherId, String content, List<String> options, List<String> optionImageKeys,
                           int correctOption, Instant now) {
        Question question = newQuestion(teacherId, now);
        question.applyChoice(content, options, optionImageKeys, correctOption, now);
        return question;
    }

    /** Tạo câu trắc nghiệm nhiều đáp án mới của một giáo viên (ADR-0033). */
    static Question createMultipleChoice(Long teacherId, String content, List<String> options,
                                         List<Integer> correctOptions, Instant now) {
        return createMultipleChoice(teacherId, content, options, null, correctOptions, now);
    }

    /** Tạo câu trắc nghiệm nhiều đáp án có hình ở lựa chọn (ADR-0036). */
    static Question createMultipleChoice(Long teacherId, String content, List<String> options,
                                         List<String> optionImageKeys, List<Integer> correctOptions, Instant now) {
        Question question = newQuestion(teacherId, now);
        question.applyMultipleChoice(content, options, optionImageKeys, correctOptions, now);
        return question;
    }

    /** Tạo câu trắc nghiệm đúng sai mới của một giáo viên (ADR-0034). */
    static Question createTrueFalse(Long teacherId, String content, List<String> statements,
                                    List<Boolean> correctFlags, Instant now) {
        return createTrueFalse(teacherId, content, statements, null, correctFlags, now);
    }

    /** Tạo câu trắc nghiệm đúng sai có hình ở ý (ADR-0036). */
    static Question createTrueFalse(Long teacherId, String content, List<String> statements,
                                    List<String> statementImageKeys, List<Boolean> correctFlags, Instant now) {
        Question question = newQuestion(teacherId, now);
        question.applyTrueFalse(content, statements, statementImageKeys, correctFlags, now);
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
        update(content, options, null, correctOption, now);
    }

    /** Như {@link #update(String, List, int, Instant)}, kèm hình của từng lựa chọn (ADR-0036). */
    void update(String content, List<String> options, List<String> optionImageKeys, int correctOption, Instant now) {
        requireActive();
        applyChoice(content, options, optionImageKeys, correctOption, Objects.requireNonNull(now, "now"));
    }

    /** Sửa toàn bộ nội dung, câu thành câu trắc nghiệm nhiều đáp án. */
    void updateMultipleChoice(String content, List<String> options, List<Integer> correctOptions, Instant now) {
        updateMultipleChoice(content, options, null, correctOptions, now);
    }

    /** Như {@link #updateMultipleChoice(String, List, List, Instant)}, kèm hình của từng lựa chọn. */
    void updateMultipleChoice(String content, List<String> options, List<String> optionImageKeys,
                              List<Integer> correctOptions, Instant now) {
        requireActive();
        applyMultipleChoice(content, options, optionImageKeys, correctOptions, Objects.requireNonNull(now, "now"));
    }

    /** Sửa toàn bộ nội dung, câu thành câu trắc nghiệm đúng sai. */
    void updateTrueFalse(String content, List<String> statements, List<Boolean> correctFlags, Instant now) {
        updateTrueFalse(content, statements, null, correctFlags, now);
    }

    /** Như {@link #updateTrueFalse(String, List, List, Instant)}, kèm hình của từng ý. */
    void updateTrueFalse(String content, List<String> statements, List<String> statementImageKeys,
                         List<Boolean> correctFlags, Instant now) {
        requireActive();
        applyTrueFalse(content, statements, statementImageKeys, correctFlags, Objects.requireNonNull(now, "now"));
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
     * Đặt chuyên đề và mức độ (ADR-0035); {@code null} là bỏ phân loại tương ứng. Chuyên đề đã được service kiểm
     * tra là của giáo viên này.
     */
    void classify(Long topicId, Difficulty difficulty, Instant now) {
        requireActive();
        this.topicId = topicId;
        this.difficulty = difficulty;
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

    private void applyChoice(String content, List<String> options, List<String> optionImageKeys, int correctOption,
                             Instant now) {
        String trimmedContent = requireText(content, "content").trim();
        List<String> imageKeys = normalizeImageKeys(optionImageKeys, options);
        List<String> trimmedOptions = trimOptions(options, imageKeys);
        if (correctOption < 0 || correctOption >= trimmedOptions.size()) {
            throw new IllegalArgumentException("correctOption must be between 0 and " + (trimmedOptions.size() - 1));
        }
        this.type = QuestionType.SINGLE_CHOICE;
        this.content = trimmedContent;
        this.options = trimmedOptions;
        this.optionImageKeys = imageKeys;
        this.correctOption = (short) correctOption;
        this.correctOptions = null;
        this.correctFlags = null;
        this.acceptedAnswers = null;
        this.updatedAt = now;
    }

    private void applyMultipleChoice(String content, List<String> options, List<String> optionImageKeys,
                                     List<Integer> correctOptions, Instant now) {
        String trimmedContent = requireText(content, "content").trim();
        List<String> imageKeys = normalizeImageKeys(optionImageKeys, options);
        List<String> trimmedOptions = trimOptions(options, imageKeys);
        this.type = QuestionType.MULTIPLE_CHOICE;
        this.content = trimmedContent;
        this.options = trimmedOptions;
        this.optionImageKeys = imageKeys;
        this.correctOption = null;
        this.correctOptions = sortedIndexes(correctOptions, trimmedOptions.size());
        this.correctFlags = null;
        this.acceptedAnswers = null;
        this.updatedAt = now;
    }

    private void applyTrueFalse(String content, List<String> statements, List<String> statementImageKeys,
                                List<Boolean> correctFlags, Instant now) {
        String trimmedContent = requireText(content, "content").trim();
        Objects.requireNonNull(statements, "statements");
        if (statements.size() != TRUE_FALSE_STATEMENTS) {
            throw new IllegalArgumentException("a true/false question has exactly " + TRUE_FALSE_STATEMENTS
                    + " statements");
        }
        List<String> imageKeys = normalizeImageKeys(statementImageKeys, statements);
        List<String> trimmedStatements = trimOptions(statements, imageKeys);
        Objects.requireNonNull(correctFlags, "correctFlags");
        if (correctFlags.size() != TRUE_FALSE_STATEMENTS || correctFlags.stream().anyMatch(Objects::isNull)) {
            throw new IllegalArgumentException("correctFlags must have " + TRUE_FALSE_STATEMENTS + " true/false values");
        }
        this.type = QuestionType.TRUE_FALSE;
        this.content = trimmedContent;
        this.options = trimmedStatements;
        this.optionImageKeys = imageKeys;
        this.correctOption = null;
        this.correctOptions = null;
        this.correctFlags = List.copyOf(correctFlags);
        this.acceptedAnswers = null;
        this.updatedAt = now;
    }

    /**
     * Các vị trí đúng bỏ trùng và sắp xếp, ví dụ {@code [2, 0, 2]} thành {@code [0, 2]}. Phải có ít nhất một vị trí
     * và mọi vị trí nằm trong các lựa chọn.
     */
    static List<Integer> sortedIndexes(List<Integer> indexes, int optionCount) {
        Objects.requireNonNull(indexes, "correctOptions");
        TreeSet<Integer> sorted = new TreeSet<>();
        for (Integer index : indexes) {
            if (index == null || index < 0 || index >= optionCount) {
                throw new IllegalArgumentException("correctOptions must be between 0 and " + (optionCount - 1));
            }
            sorted.add(index);
        }
        if (sorted.isEmpty()) {
            throw new IllegalArgumentException("correctOptions must not be empty");
        }
        return List.copyOf(sorted);
    }

    private void applyShortAnswer(String content, List<String> acceptedAnswers, Instant now) {
        String trimmedContent = requireText(content, "content").trim();
        List<String> answers = distinctAnswers(acceptedAnswers);
        this.type = QuestionType.SHORT_ANSWER;
        this.content = trimmedContent;
        this.options = List.of();
        this.optionImageKeys = null;
        this.correctOption = null;
        this.correctOptions = null;
        this.correctFlags = null;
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

    /**
     * Bỏ khoảng trắng hai đầu từng lựa chọn. Lựa chọn có hình thì được để trống chữ (ADR-0036), lựa chọn không hình
     * thì phải có chữ.
     *
     * @param imageKeys key ảnh đã chuẩn hóa bằng {@link #normalizeImageKeys}, có thể {@code null}
     */
    private static List<String> trimOptions(List<String> options, List<String> imageKeys) {
        Objects.requireNonNull(options, "options");
        if (options.size() < MIN_OPTIONS || options.size() > MAX_OPTIONS) {
            throw new IllegalArgumentException(
                    "options must have between " + MIN_OPTIONS + " and " + MAX_OPTIONS + " items");
        }
        List<String> trimmed = new ArrayList<>(options.size());
        for (int i = 0; i < options.size(); i++) {
            String option = options.get(i) == null ? "" : options.get(i).trim();
            boolean hasImage = imageKeys != null && imageKeys.get(i) != null;
            if (option.isEmpty() && !hasImage) {
                throw new IllegalArgumentException("option must not be blank");
            }
            trimmed.add(option);
        }
        return List.copyOf(trimmed);
    }

    /**
     * Mảng key ảnh của lựa chọn phải dài bằng mảng lựa chọn; key rỗng coi như không có hình. Không có hình nào thì
     * trả {@code null} để cột lưu {@code NULL}, không lưu mảng toàn {@code null}.
     */
    static List<String> normalizeImageKeys(List<String> imageKeys, List<String> options) {
        if (imageKeys == null || imageKeys.stream().allMatch(key -> key == null || key.isBlank())) {
            return null;
        }
        if (options == null || imageKeys.size() != options.size()) {
            throw new IllegalArgumentException("optionImageKeys must have one entry per option");
        }
        return Collections.unmodifiableList(imageKeys.stream()
                .map(key -> key == null || key.isBlank() ? null : key)
                .collect(ArrayList::new, ArrayList::add, ArrayList::addAll));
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

    /** Danh sách không sửa được; rỗng với câu trả lời ngắn, là 4 ý với câu đúng sai. */
    List<String> getOptions() {
        return options;
    }

    /** Chỉ có với câu trắc nghiệm một đáp án. */
    Integer getCorrectOption() {
        return correctOption == null ? null : correctOption.intValue();
    }

    /** Chỉ có với câu trắc nghiệm nhiều đáp án; danh sách không sửa được. */
    List<Integer> getCorrectOptions() {
        return correctOptions;
    }

    /** Chỉ có với câu trắc nghiệm đúng sai; danh sách không sửa được. */
    List<Boolean> getCorrectFlags() {
        return correctFlags;
    }

    /** Danh sách không sửa được; chỉ có ({@code null} với loại khác) với câu trả lời ngắn. */
    List<String> getAcceptedAnswers() {
        return acceptedAnswers;
    }

    String getImageKey() {
        return imageKey;
    }

    /** Key ảnh của từng lựa chọn, dài bằng các lựa chọn; {@code null} nếu không lựa chọn nào có hình (ADR-0036). */
    List<String> getOptionImageKeys() {
        return optionImageKeys;
    }

    String getExplanation() {
        return explanation;
    }

    Long getTopicId() {
        return topicId;
    }

    Difficulty getDifficulty() {
        return difficulty;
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
