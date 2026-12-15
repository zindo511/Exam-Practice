/**
 * Đáp án và lựa chọn của câu trắc nghiệm: câu một đáp án dùng `correctOption` / `selectedOption`, câu nhiều đáp án
 * (ADR-0033) dùng `correctOptions` / `selectedOptions`. Các hàm ở đây cho màn hiển thị không phải phân biệt hai loại.
 */

export type CorrectKey = { correctOption: number | null; correctOptions?: number[] | null };

export type ChosenKey = { selectedOption: number | null; selectedOptions?: number[] | null };

/** Lựa chọn ở vị trí `index` có phải đáp án đúng không. */
export function isCorrectOption(question: CorrectKey, index: number): boolean {
    return question.correctOption === index || (question.correctOptions?.includes(index) ?? false);
}

/** Học sinh có chọn lựa chọn ở vị trí `index` không. */
export function isChosenOption(answer: ChosenKey, index: number): boolean {
    return answer.selectedOption === index || (answer.selectedOptions?.includes(index) ?? false);
}

/** Học sinh chưa chọn lựa chọn nào (câu trắc nghiệm). */
export function hasNoChoice(answer: ChosenKey): boolean {
    return answer.selectedOption === null && (answer.selectedOptions == null || answer.selectedOptions.length === 0);
}
