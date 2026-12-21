package vn.exampractice.examination.internal;

/**
 * Mức độ của câu trong bản chụp đề (ADR-0035), chép từ {@code Difficulty} của examdesign lúc mở kỳ thi. Viết riêng
 * để entity của examination không phụ thuộc kiểu của module khác (README 4.3).
 */
enum Difficulty {

    /** Biết. */
    KNOW,

    /** Hiểu. */
    UNDERSTAND,

    /** Vận dụng. */
    APPLY
}
