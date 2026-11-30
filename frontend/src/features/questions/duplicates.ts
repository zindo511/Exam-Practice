import type { Question } from './api';

/**
 * Câu trùng khi nhập nhiều câu:
 * - `bank`: đã có trong ngân hàng (`question` là câu có sẵn);
 * - `batch`: trùng một câu đứng trước trong cùng đoạn dán (`firstIndex` là vị trí câu đó, từ 0).
 * `null` là không trùng.
 */
export type DuplicateMark =
    | { kind: 'bank'; question: Question }
    | { kind: 'batch'; firstIndex: number }
    | null;

/** Bỏ khoảng trắng thừa và không phân biệt hoa thường. */
export function normalizeText(text: string): string {
    return text.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');
}

/**
 * Hai câu trùng khi nội dung giống nhau **và** các lựa chọn giống nhau, không tính thứ tự lựa chọn. Chỉ trùng
 * đề bài (ví dụ "Tính giá trị biểu thức sau:" với lựa chọn khác) thì không tính là trùng. Đáp án đúng và hình
 * không được so.
 */
function duplicateKey(content: string, options: string[]): string {
    const sortedOptions = options.map(normalizeText).sort();
    // Ký tự \u0000 không có trong text gõ vào, nên không ghép nhầm hai phần.
    return [normalizeText(content), ...sortedOptions].join('\u0000');
}

/**
 * Đánh dấu từng câu đã tách. Trùng ngân hàng được ưu tiên: mọi câu giống một câu có sẵn đều là `bank`.
 * Câu rỗng không đánh dấu (đã có lỗi "Thiếu nội dung").
 *
 * @param existing câu trong ngân hàng có cùng nội dung (backend chỉ so nội dung); ở đây so thêm lựa chọn
 */
export function markDuplicates(parsed: { content: string; options: string[] }[], existing: Question[]): DuplicateMark[] {
    const bank = new Map<string, Question>();
    for (const question of existing) {
        const key = duplicateKey(question.content, question.options);
        if (!bank.has(key)) {
            bank.set(key, question);
        }
    }
    const firstSeen = new Map<string, number>();
    return parsed.map((q, index) => {
        if (normalizeText(q.content) === '') {
            return null;
        }
        const key = duplicateKey(q.content, q.options);
        const inBank = bank.get(key);
        if (inBank !== undefined) {
            return { kind: 'bank', question: inBank };
        }
        const first = firstSeen.get(key);
        if (first !== undefined) {
            return { kind: 'batch', firstIndex: first };
        }
        firstSeen.set(key, index);
        return null;
    });
}
