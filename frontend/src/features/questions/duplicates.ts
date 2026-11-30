import type { Question } from './api';

/**
 * Câu trùng khi nhập nhiều câu:
 * - `bank`: nội dung đã có trong ngân hàng (`question` là câu có sẵn);
 * - `batch`: trùng một câu đứng trước trong cùng đoạn dán (`firstIndex` là vị trí câu đó, từ 0).
 * `null` là không trùng.
 */
export type DuplicateMark =
    | { kind: 'bank'; question: Question }
    | { kind: 'batch'; firstIndex: number }
    | null;

/** So nội dung bỏ khoảng trắng thừa và không phân biệt hoa thường, giống cách backend so (thêm gộp khoảng trắng). */
export function normalizeContent(content: string): string {
    return content.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');
}

/**
 * Đánh dấu từng câu đã tách. Trùng ngân hàng được ưu tiên: mọi câu cùng nội dung với câu có sẵn đều là `bank`.
 * Câu rỗng không đánh dấu (đã có lỗi "Thiếu nội dung").
 */
export function markDuplicates(parsed: { content: string }[], existing: Question[]): DuplicateMark[] {
    const bank = new Map<string, Question>();
    for (const question of existing) {
        const key = normalizeContent(question.content);
        if (!bank.has(key)) {
            bank.set(key, question);
        }
    }
    const firstSeen = new Map<string, number>();
    return parsed.map((q, index) => {
        const key = normalizeContent(q.content);
        if (key === '') {
            return null;
        }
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
