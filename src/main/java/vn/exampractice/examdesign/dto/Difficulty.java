package vn.exampractice.examdesign.dto;

/**
 * Mức độ nhận thức của câu hỏi theo chương trình GDPT 2018 (ADR-0035). Lưu dạng chuỗi trong cột
 * {@code difficulty}; thêm hằng mới thì thêm vào {@code CHECK} của migration.
 */
public enum Difficulty {

    /** Biết: nhận ra, nhắc lại kiến thức. */
    KNOW("Biết"),

    /** Hiểu: giải thích, so sánh, áp dụng trực tiếp. */
    UNDERSTAND("Hiểu"),

    /** Vận dụng: dùng kiến thức giải quyết tình huống mới. */
    APPLY("Vận dụng");

    private final String label;

    Difficulty(String label) {
        this.label = label;
    }

    /** Tên tiếng Việt, dùng trong thông điệp lỗi. */
    public String label() {
        return label;
    }
}
