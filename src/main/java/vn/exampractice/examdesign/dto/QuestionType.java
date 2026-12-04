package vn.exampractice.examdesign.dto;

/**
 * Loại câu hỏi (ADR-0025). Lưu dạng chuỗi trong cột {@code type}; thêm hằng mới thì thêm vào {@code CHECK} của
 * migration.
 */
public enum QuestionType {

    /** Trắc nghiệm: 2–6 lựa chọn, đúng một đáp án. */
    SINGLE_CHOICE,

    /** Trả lời ngắn: học sinh gõ đáp án, đúng khi khớp một trong các đáp án chấp nhận được. */
    SHORT_ANSWER
}
