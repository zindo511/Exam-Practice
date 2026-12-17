package vn.exampractice.examination.internal;

/**
 * Loại câu trong bản chụp đề (ADR-0025), chép từ {@code QuestionType} của examdesign lúc mở kỳ thi. Viết riêng
 * để entity của examination không phụ thuộc kiểu của module khác (README 4.3).
 */
enum QuestionType {

    /** Trắc nghiệm: học sinh chọn một lựa chọn. */
    SINGLE_CHOICE,

    /** Trắc nghiệm nhiều đáp án (ADR-0033): học sinh chọn mọi lựa chọn đúng. */
    MULTIPLE_CHOICE,

    /** Trắc nghiệm đúng sai (ADR-0034): học sinh chọn Đúng hoặc Sai cho từng ý trong 4 ý. */
    TRUE_FALSE,

    /** Trả lời ngắn: học sinh gõ đáp án. */
    SHORT_ANSWER
}
