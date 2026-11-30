import type { DuplicateResult, Question } from './api';

/**
 * Câu trùng khi nhập nhiều câu:
 * - `bank`: đã có trong ngân hàng (`question` là câu có sẵn);
 * - `batch`: trùng một câu đứng trước trong cùng đoạn dán (`firstIndex` là vị trí câu đó, từ 0).
 * `null` là không trùng.
 *
 * Backend quyết định thế nào là trùng (cùng nội dung và cùng lựa chọn, `QuestionService.findDuplicates`);
 * ở đây chỉ chuyển kết quả thành dấu cho từng câu.
 */
export type DuplicateMark =
    | { kind: 'bank'; question: Question }
    | { kind: 'batch'; firstIndex: number }
    | null;

/** Một dấu cho mỗi câu trong `count` câu đã gửi; câu không có trong `results` là không trùng. */
export function toMarks(count: number, results: DuplicateResult[]): DuplicateMark[] {
    const marks: DuplicateMark[] = Array.from({ length: count }, () => null);
    for (const result of results) {
        if (result.index < 0 || result.index >= count) {
            continue;
        }
        if (result.existing !== null) {
            marks[result.index] = { kind: 'bank', question: result.existing };
        } else if (result.duplicateOf !== null) {
            marks[result.index] = { kind: 'batch', firstIndex: result.duplicateOf };
        }
    }
    return marks;
}
