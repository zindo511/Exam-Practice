import type { QuestionType } from '../questions/api';

/** Số câu tối đa của một đề (README 3.2). */
export const MAX_QUESTIONS = 100;

/** Trọng số của câu trong đề: số nguyên 1–100, mặc định 1 (ADR-0034). */
export const MIN_WEIGHT = 1;
export const MAX_WEIGHT = 100;
export const DEFAULT_WEIGHT = 1;

/** Thang điểm dùng để hiện điểm quy đổi khi soạn đề; thang thật chọn khi tạo kỳ thi. */
export const PREVIEW_SCALE = 10;

/** Một câu trong ngân hàng, đủ để hiển thị. */
export type BankQuestion = {
    id: number;
    type: QuestionType;
    content: string;
    imageUrl: string | null;
    options: string[];
    correctOption: number | null;
    correctOptions?: number[] | null;
    correctFlags?: boolean[] | null;
    acceptedAnswers: string[] | null;
    explanation: string | null;
    /** Hình của từng lựa chọn (ADR-0036); không có hoặc `null` là không có hình nào. */
    optionImageUrls?: (string | null)[] | null;
};

/** Một câu trong đề đang soạn: câu ngân hàng kèm trọng số trong đề này. */
export type DraftQuestion = BankQuestion & { weight: number };

/** Câu và trọng số, phần được lưu của danh sách câu trong đề. */
export type ExamEntry = { questionId: number; weight: number };

/** Thêm vào cuối đề với trọng số mặc định. Câu đã có, hoặc đề đã đủ câu, thì giữ nguyên. */
export function addQuestion(questions: DraftQuestion[], question: BankQuestion): DraftQuestion[] {
    if (questions.length >= MAX_QUESTIONS || questions.some((q) => q.id === question.id)) {
        return questions;
    }
    return [...questions, { ...question, weight: DEFAULT_WEIGHT }];
}

export function removeQuestion(questions: DraftQuestion[], id: number): DraftQuestion[] {
    return questions.filter((q) => q.id !== id);
}

/** Thay câu cùng ID bằng bản vừa sửa, giữ nguyên vị trí và trọng số. Câu không có trong đề thì giữ nguyên danh sách. */
export function replaceQuestion(questions: DraftQuestion[], question: BankQuestion): DraftQuestion[] {
    return questions.map((q) => (q.id === question.id ? { ...question, weight: q.weight } : q));
}

/** Đổi trọng số của một câu. */
export function setWeight(questions: DraftQuestion[], id: number, weight: number): DraftQuestion[] {
    return questions.map((q) => (q.id === id ? { ...q, weight } : q));
}

/** Đặt cùng trọng số cho mọi câu cùng loại, ví dụ mọi câu đúng sai trọng số 4. */
export function setTypeWeight(questions: DraftQuestion[], type: QuestionType, weight: number): DraftQuestion[] {
    return questions.map((q) => (q.type === type ? { ...q, weight } : q));
}

/** Số câu và trọng số chung của một loại câu trong đề; `weight` là `null` nếu các câu có trọng số khác nhau. */
export type TypeWeight = { type: QuestionType; count: number; weight: number | null };

/** Các loại câu có trong đề, theo thứ tự xuất hiện. */
export function typeWeights(questions: DraftQuestion[]): TypeWeight[] {
    const result: TypeWeight[] = [];
    for (const q of questions) {
        const found = result.find((item) => item.type === q.type);
        if (found === undefined) {
            result.push({ type: q.type, count: 1, weight: q.weight });
        } else {
            found.count += 1;
            if (found.weight !== q.weight) {
                found.weight = null;
            }
        }
    }
    return result;
}

/**
 * Điểm tối đa của một câu khi quy về `scale`: trọng số × thang / tổng trọng số, làm tròn 2 chữ số như backend
 * (ADR-0034). Đề chưa có câu thì 0.
 */
export function pointsOf(weight: number, totalWeight: number, scale: number = PREVIEW_SCALE): number {
    if (totalWeight <= 0) {
        return 0;
    }
    return Math.round((weight * scale * 100) / totalWeight) / 100;
}

export function totalWeight(questions: DraftQuestion[]): number {
    return questions.reduce((sum, q) => sum + q.weight, 0);
}

/** Phần được lưu của danh sách câu: thứ tự và trọng số. */
export function entriesOf(questions: DraftQuestion[]): ExamEntry[] {
    return questions.map((q) => ({ questionId: q.id, weight: q.weight }));
}

/** Đổi chỗ câu ở `index` với câu kề trên (`-1`) hoặc kề dưới (`1`). Ra ngoài danh sách thì giữ nguyên. */
export function moveQuestion(questions: DraftQuestion[], index: number, direction: -1 | 1): DraftQuestion[] {
    const target = index + direction;
    if (index < 0 || index >= questions.length || target < 0 || target >= questions.length) {
        return questions;
    }
    const moved = [...questions];
    [moved[index], moved[target]] = [moved[target]!, moved[index]!];
    return moved;
}

/**
 * Chuyển câu ở `from` tới vị trí `to` (kéo thả): các câu giữa hai vị trí dồn lên hoặc xuống một chỗ. Vị trí
 * ngoài danh sách, hoặc thả tại chỗ, thì giữ nguyên.
 */
export function moveTo(questions: DraftQuestion[], from: number, to: number): DraftQuestion[] {
    if (from === to || from < 0 || to < 0 || from >= questions.length || to >= questions.length) {
        return questions;
    }
    const moved = [...questions];
    const [item] = moved.splice(from, 1);
    moved.splice(to, 0, item!);
    return moved;
}

/** Hai danh sách có cùng câu theo cùng thứ tự và cùng trọng số không; dùng để biết đề có thay đổi chưa lưu. */
export function sameEntries(a: ExamEntry[], b: ExamEntry[]): boolean {
    return a.length === b.length
        && a.every((entry, i) => entry.questionId === b[i]!.questionId && entry.weight === b[i]!.weight);
}
