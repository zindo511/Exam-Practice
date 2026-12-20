import type { QuestionType } from './api';

/** Tiêu đề phần theo loại câu, theo cách gọi của đề thi THPT từ 2025 (ADR-0034). */
const PART_TITLES: Record<QuestionType, string> = {
    SINGLE_CHOICE: 'Câu trắc nghiệm nhiều phương án lựa chọn',
    MULTIPLE_CHOICE: 'Câu trắc nghiệm nhiều đáp án đúng',
    TRUE_FALSE: 'Câu trắc nghiệm đúng sai',
    SHORT_ANSWER: 'Câu trắc nghiệm trả lời ngắn',
};

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/** Số La Mã cho số thứ tự phần; đề xếp xen kẽ quá 10 phần thì dùng số thường. */
function roman(n: number): string {
    return ROMAN[n - 1] ?? String(n);
}

/** Một phần của đề: khối câu cùng loại đứng liền nhau. */
export type ExamPart<T> = {
    /** "Phần II". */
    label: string;
    /** "Câu trắc nghiệm đúng sai". */
    title: string;
    type: QuestionType;
    /** Vị trí (đếm từ 0) của câu đầu và câu cuối của phần trong danh sách. */
    first: number;
    last: number;
    items: T[];
};

/**
 * Chia danh sách câu (theo thứ tự đang hiện) thành các phần: mỗi khối câu cùng loại đứng liền nhau là một phần
 * (ADR-0034). Đảo câu chỉ trong từng phần nên chia trên thứ tự đã đảo vẫn ra đúng các phần của đề.
 */
export function splitParts<T extends { type: QuestionType }>(items: T[]): ExamPart<T>[] {
    const parts: ExamPart<T>[] = [];
    items.forEach((item, index) => {
        const last = parts.at(-1);
        if (last !== undefined && last.type === item.type) {
            last.items.push(item);
            last.last = index;
            return;
        }
        const number = parts.length + 1;
        parts.push({
            label: `Phần ${roman(number)}`,
            title: PART_TITLES[item.type],
            type: item.type,
            first: index,
            last: index,
            items: [item],
        });
    });
    return parts;
}

/** Phần chứa câu ở vị trí `index`; đề chỉ có một phần thì không cần hiện phần nên trả `undefined`. */
export function partOf<T>(parts: ExamPart<T>[], index: number): ExamPart<T> | undefined {
    if (parts.length < 2) {
        return undefined;
    }
    return parts.find((part) => index >= part.first && index <= part.last);
}

/** Điểm của một phần trên thang của đề; `null` khi có câu chưa được xem điểm. */
export function partPoints(items: { earnedPoints: number | null; maxPoints: number | null }[]): { earned: number; max: number } | null {
    let earned = 0;
    let max = 0;
    for (const item of items) {
        if (item.earnedPoints === null || item.maxPoints === null) {
            return null;
        }
        earned += item.earnedPoints;
        max += item.maxPoints;
    }
    return { earned, max };
}

/** Các phần còn câu sau khi lọc (ví dụ chỉ câu sai), giữ nguyên nhãn và thứ tự phần của cả đề. */
export function shownParts<T>(parts: ExamPart<T>[], shown: T[]): { part: ExamPart<T>; items: T[] }[] {
    const visible = new Set(shown);
    return parts
        .map((part) => ({ part, items: part.items.filter((item) => visible.has(item)) }))
        .filter((group) => group.items.length > 0);
}
