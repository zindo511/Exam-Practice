package vn.exampractice.examdesign.internal;

import vn.exampractice.examdesign.dto.Difficulty;
import vn.exampractice.examdesign.dto.QuestionType;

/**
 * Điều kiện lọc ngân hàng câu hỏi ({@code GET /api/design/questions}); các điều kiện ghép bằng "và", điều kiện
 * rỗng là không lọc.
 *
 * @param keyword      lọc theo nội dung; rỗng hoặc toàn khoảng trắng thì không lọc
 * @param type         loại câu
 * @param unused       chỉ lấy câu chưa nằm trong đề nào đang dùng
 * @param subjectId    môn (ADR-0035)
 * @param topicId      chuyên đề
 * @param difficulty   mức độ
 * @param unclassified chỉ lấy câu thiếu chuyên đề hoặc mức độ
 */
record QuestionFilter(String keyword, QuestionType type, boolean unused, Long subjectId, Long topicId,
                      Difficulty difficulty, boolean unclassified) {

    /** Không lọc gì. */
    static final QuestionFilter NONE = new QuestionFilter(null, null, false, null, null, null, false);

    /** Lọc theo từ khóa, loại câu và "chưa dùng", như trước khi có phân loại. */
    QuestionFilter(String keyword, QuestionType type, boolean unused) {
        this(keyword, type, unused, null, null, null, false);
    }
}
