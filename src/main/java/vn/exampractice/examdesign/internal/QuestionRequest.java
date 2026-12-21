package vn.exampractice.examdesign.internal;

import java.util.List;
import java.util.Objects;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import vn.exampractice.examdesign.dto.Difficulty;
import vn.exampractice.examdesign.dto.QuestionType;

/**
 * Body của {@code POST} và {@code PUT /api/design/questions}. Sửa câu hỏi gửi lại đủ mọi field, vì
 * {@code correctOption} phụ thuộc vào {@code options}.
 *
 * <p>Field cần có tùy loại câu (ADR-0025, ADR-0033, ADR-0034); field của loại khác bị bỏ qua:
 * <ul>
 *   <li>{@code SINGLE_CHOICE} (mặc định khi bỏ trống {@code type}): {@code options} và {@code correctOption};</li>
 *   <li>{@code MULTIPLE_CHOICE}: {@code options} và {@code correctOptions};</li>
 *   <li>{@code TRUE_FALSE}: {@code content} là đoạn dẫn, {@code options} là đúng 4 ý và {@code correctFlags} là
 *       đúng sai của từng ý;</li>
 *   <li>{@code SHORT_ANSWER}: {@code acceptedAnswers}; {@code options} bỏ trống (không gửi).</li>
 * </ul>
 *
 * @param correctOption   vị trí đáp án đúng trong {@code options}, bắt đầu từ 0
 * @param imageKey        key ảnh lấy từ {@code POST /api/design/images}; bỏ trống là câu không có ảnh. Sửa câu
 *                        mà muốn giữ ảnh thì gửi lại key cũ
 * @param type            loại câu; bỏ trống là trắc nghiệm
 * @param acceptedAnswers các đáp án chấp nhận được của câu trả lời ngắn
 * @param explanation     lời giải / giải thích đáp án (không bắt buộc, tối đa 4000 ký tự)
 * @param correctOptions  các vị trí đáp án đúng của câu nhiều đáp án, bắt đầu từ 0; trùng thì chỉ tính một lần
 * @param correctFlags    ý nào đúng ({@code true}) hay sai ({@code false}) của câu đúng sai, theo thứ tự ý
 * @param topicId         chuyên đề của câu (ADR-0035); bỏ trống là chưa phân loại. Sửa câu gửi lại giá trị cũ để giữ
 * @param difficulty      mức độ Biết, Hiểu, Vận dụng; bỏ trống là chưa phân loại
 * @param optionImageKeys key ảnh của từng lựa chọn hay từng ý (ADR-0036), dài bằng {@code options}, phần tử rỗng là
 *                        lựa chọn không có hình; bỏ trống là không có hình nào. Lựa chọn có hình thì được để trống chữ
 */
record QuestionRequest(
        @NotBlank(message = "Không được để trống")
        @Size(max = 2000, message = "Tối đa 2000 ký tự")
        String content,

        @Size(min = Question.MIN_OPTIONS, max = Question.MAX_OPTIONS, message = "Phải có từ 2 đến 6 lựa chọn")
        List<@Size(max = 500, message = "Mỗi lựa chọn tối đa 500 ký tự") String> options,

        @Min(value = 0, message = "Phải lớn hơn hoặc bằng 0")
        Integer correctOption,

        @Size(max = 64, message = "Tối đa 64 ký tự")
        String imageKey,

        QuestionType type,

        @Size(max = Question.MAX_ACCEPTED_ANSWERS, message = "Tối đa 10 đáp án")
        List<@NotBlank(message = "Đáp án không được để trống")
             @Size(max = Question.MAX_ANSWER_LENGTH, message = "Mỗi đáp án tối đa 200 ký tự") String> acceptedAnswers,

        @Size(max = Question.MAX_EXPLANATION_LENGTH, message = "Tối đa 4000 ký tự")
        String explanation,

        @Size(max = Question.MAX_OPTIONS, message = "Tối đa 6 đáp án đúng")
        List<@NotNull(message = "Không được để trống")
             @Min(value = 0, message = "Phải lớn hơn hoặc bằng 0") Integer> correctOptions,

        List<Boolean> correctFlags,

        Long topicId,

        Difficulty difficulty,

        @Size(max = Question.MAX_OPTIONS, message = "Tối đa 6 hình")
        List<@Size(max = 64, message = "Tối đa 64 ký tự") String> optionImageKeys) {

    /** Câu một đáp án hoặc trả lời ngắn, không gửi {@code correctOptions}. */
    QuestionRequest(String content, List<String> options, Integer correctOption, String imageKey, QuestionType type,
                    List<String> acceptedAnswers, String explanation) {
        this(content, options, correctOption, imageKey, type, acceptedAnswers, explanation, null);
    }

    /** Câu không phải đúng sai, không gửi {@code correctFlags}. */
    QuestionRequest(String content, List<String> options, Integer correctOption, String imageKey, QuestionType type,
                    List<String> acceptedAnswers, String explanation, List<Integer> correctOptions) {
        this(content, options, correctOption, imageKey, type, acceptedAnswers, explanation, correctOptions, null);
    }

    /** Câu chưa phân loại (ADR-0035). */
    QuestionRequest(String content, List<String> options, Integer correctOption, String imageKey, QuestionType type,
                    List<String> acceptedAnswers, String explanation, List<Integer> correctOptions,
                    List<Boolean> correctFlags) {
        this(content, options, correctOption, imageKey, type, acceptedAnswers, explanation, correctOptions,
                correctFlags, null, null);
    }

    /** Không có hình ở lựa chọn (ADR-0036). */
    QuestionRequest(String content, List<String> options, Integer correctOption, String imageKey, QuestionType type,
                    List<String> acceptedAnswers, String explanation, List<Integer> correctOptions,
                    List<Boolean> correctFlags, Long topicId, Difficulty difficulty) {
        this(content, options, correctOption, imageKey, type, acceptedAnswers, explanation, correctOptions,
                correctFlags, topicId, difficulty, null);
    }

    /** Hình của lựa chọn: không có hình nào là {@code null}; câu trả lời ngắn không có lựa chọn nên bỏ qua. */
    List<String> effectiveOptionImageKeys() {
        return isShortAnswer() ? null : optionImageKeys;
    }

    /** Mảng hình của lựa chọn, nếu có, phải dài bằng mảng lựa chọn. */
    @AssertTrue(message = "Số hình phải bằng số lựa chọn")
    boolean isOptionImageCountMatching() {
        return isShortAnswer() || optionImageKeys == null || options == null
                || optionImageKeys.size() == options.size();
    }

    /** Lựa chọn không có hình thì phải có chữ (ADR-0036). */
    @AssertTrue(message = "Lựa chọn không được để trống (trừ khi có hình)")
    boolean isOptionTextPresent() {
        if (isShortAnswer() || options == null) {
            return true;
        }
        for (int i = 0; i < options.size(); i++) {
            boolean blank = options.get(i) == null || options.get(i).isBlank();
            boolean hasImage = optionImageKeys != null && i < optionImageKeys.size()
                    && optionImageKeys.get(i) != null && !optionImageKeys.get(i).isBlank();
            if (blank && !hasImage) {
                return false;
            }
        }
        return true;
    }

    /** Loại câu thật sự: bỏ trống {@code type} là trắc nghiệm, để client cũ vẫn dùng được. */
    QuestionType effectiveType() {
        return type == null ? QuestionType.SINGLE_CHOICE : type;
    }

    boolean isShortAnswer() {
        return effectiveType() == QuestionType.SHORT_ANSWER;
    }

    /** Câu trắc nghiệm phải có lựa chọn; số lượng do {@code @Size} của {@code options} kiểm tra. */
    @AssertTrue(message = "Không được để trống")
    boolean isOptionsPresent() {
        return isShortAnswer() || options != null;
    }

    boolean isMultipleChoice() {
        return effectiveType() == QuestionType.MULTIPLE_CHOICE;
    }

    boolean isTrueFalse() {
        return effectiveType() == QuestionType.TRUE_FALSE;
    }

    private boolean isSingleChoice() {
        return effectiveType() == QuestionType.SINGLE_CHOICE;
    }

    /** Câu trắc nghiệm một đáp án phải có đáp án đúng. */
    @AssertTrue(message = "Không được để trống")
    boolean isCorrectOptionPresent() {
        return !isSingleChoice() || correctOption != null;
    }

    /**
     * {@code correctOption} phải trỏ vào một lựa chọn có thật. Khi một trong hai field còn trống
     * thì bỏ qua, vì lỗi đã được báo ở field đó.
     */
    @AssertTrue(message = "Phải là vị trí của một lựa chọn trong options")
    boolean isCorrectOptionInRange() {
        return !isSingleChoice() || options == null || correctOption == null || correctOption < options.size();
    }

    /** Câu nhiều đáp án phải có ít nhất một đáp án đúng. */
    @AssertTrue(message = "Phải có ít nhất 1 đáp án đúng")
    boolean isCorrectOptionsPresent() {
        return !isMultipleChoice() || (correctOptions != null && !correctOptions.isEmpty());
    }

    /** Mỗi vị trí trong {@code correctOptions} phải trỏ vào một lựa chọn có thật. */
    @AssertTrue(message = "Phải là vị trí của các lựa chọn trong options")
    boolean isCorrectOptionsInRange() {
        return !isMultipleChoice() || options == null || correctOptions == null
                || correctOptions.stream().allMatch(index -> index == null || index < options.size());
    }

    /** Câu đúng sai có đúng 4 ý. Thiếu {@code options} thì để lỗi khác báo. */
    @AssertTrue(message = "Câu đúng sai phải có đúng 4 ý")
    boolean isTrueFalseStatementCount() {
        return !isTrueFalse() || options == null || options.size() == Question.TRUE_FALSE_STATEMENTS;
    }

    /** Câu đúng sai phải đánh dấu đúng hoặc sai cho cả 4 ý. */
    @AssertTrue(message = "Phải chọn Đúng hoặc Sai cho cả 4 ý")
    boolean isCorrectFlagsPresent() {
        return !isTrueFalse() || (correctFlags != null && correctFlags.size() == Question.TRUE_FALSE_STATEMENTS
                && correctFlags.stream().noneMatch(Objects::isNull));
    }

    /** Câu trả lời ngắn phải có ít nhất một đáp án chấp nhận được. */
    @AssertTrue(message = "Phải có ít nhất 1 đáp án")
    boolean isAcceptedAnswersPresent() {
        return !isShortAnswer() || (acceptedAnswers != null && !acceptedAnswers.isEmpty());
    }
}
