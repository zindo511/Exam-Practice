import { http } from '../../shared/http';
import type { PageResponse } from '../../shared/page';
import type { Difficulty, Question, QuestionType } from '../questions/api';
import type { ExamEntry } from './examQuestions';

/** Thông tin tóm tắt của đề, dùng ở danh sách. */
export type Exam = {
    id: number;
    /** Thư mục chứa đề (ADR-0028). */
    folderId: number;
    title: string;
    durationMinutes: number;
    questionCount: number;
    createdAt: string;
    updatedAt: string;
};

/** Một câu trong đề; `position` bắt đầu từ 1. */
export type ExamQuestionItem = {
    position: number;
    questionId: number;
    type: QuestionType;
    content: string;
    imageUrl: string | null;
    options: string[];
    /** Chỉ có với câu trắc nghiệm một đáp án. */
    correctOption: number | null;
    /** Chỉ có với câu nhiều đáp án. */
    correctOptions: number[] | null;
    /** Chỉ có với câu đúng sai (ADR-0034). */
    correctFlags: boolean[] | null;
    /** Trọng số điểm của câu trong đề, 1–100 (ADR-0034). */
    weight: number;
    /** `null` với câu trắc nghiệm. */
    acceptedAnswers: string[] | null;
    /** Lời giải / giải thích đáp án; `null` nếu chưa có. */
    explanation: string | null;
    /** Hình của từng lựa chọn (ADR-0036); `null` nếu không có hình nào. */
    optionImageUrls: (string | null)[] | null;
};

export type ExamDetail = Exam & { questions: ExamQuestionItem[] };

export type ExamInput = { title: string; durationMinutes: number };

export type NewExamInput = ExamInput & { folderId: number };

export const PAGE_SIZE = 20;

/**
 * Đề của giáo viên, mới nhất trước. Có `keyword` thì tìm trong mọi thư mục; không thì lấy đề nằm trực
 * tiếp trong `folderId`, hoặc mọi đề nếu không truyền thư mục.
 */
export function listExams(
    page: number,
    keyword: string,
    folderId?: number,
    size: number = PAGE_SIZE,
): Promise<PageResponse<Exam>> {
    const params = new URLSearchParams({ page: String(page), size: String(size) });
    if (keyword !== '') {
        params.set('keyword', keyword);
    } else if (folderId !== undefined) {
        params.set('folderId', String(folderId));
    }
    return http.get(`/api/design/exams?${params}`);
}

/** Các đề sửa gần nhất trong mọi thư mục, cho màn đầu trang Đề thi. */
export async function listRecentExams(size: number): Promise<Exam[]> {
    const params = new URLSearchParams({ sort: 'updatedAt,desc', size: String(size) });
    return (await http.get<PageResponse<Exam>>(`/api/design/exams?${params}`)).content;
}

export function getExam(id: number): Promise<ExamDetail> {
    return http.get(`/api/design/exams/${id}`);
}

/** Đề mới chưa có câu nào; thêm câu bằng `replaceExamQuestions`. */
export function createExam(input: NewExamInput): Promise<Exam> {
    return http.post('/api/design/exams', input);
}

export function updateExam(id: number, input: ExamInput): Promise<Exam> {
    return http.put(`/api/design/exams/${id}`, input);
}

export function moveExam(id: number, folderId: number): Promise<Exam> {
    return http.put(`/api/design/exams/${id}/folder`, { folderId });
}

/**
 * Thay toàn bộ danh sách câu kèm trọng số; thứ tự trong mảng là thứ tự câu. Câu không dùng được báo
 * `QUESTION_NOT_AVAILABLE`.
 */
export function replaceExamQuestions(id: number, questions: ExamEntry[]): Promise<ExamDetail> {
    return http.put(`/api/design/exams/${id}/questions`, { questions });
}

/** Backend chỉ lưu trữ. Kỳ thi đã lên lịch từ đề này sẽ không mở được. */
export function deleteExam(id: number): Promise<void> {
    return http.delete(`/api/design/exams/${id}`);
}

/** Một dòng của ma trận đề (ADR-0035): bốc `count` câu của chuyên đề; mức độ, loại câu bỏ trống là không lọc. */
export type AutoPickRule = {
    topicId: number;
    difficulty: Difficulty | null;
    type: QuestionType | null;
    count: number;
};

/**
 * Bốc ngẫu nhiên câu theo ma trận, không ghi vào đề: trả về câu theo thứ tự dòng để thêm vào danh sách đang soạn.
 * `excludeQuestionIds` là câu đang có trong đề, để không bốc trùng. Có dòng thiếu câu thì báo `AUTO_PICK_NOT_ENOUGH`
 * (thông điệp ghi số cần và số có) và không bốc câu nào.
 */
export function autoPickQuestions(examId: number, rules: AutoPickRule[], excludeQuestionIds: number[]): Promise<Question[]> {
    return http.post(`/api/design/exams/${examId}/auto-pick`, { rules, excludeQuestionIds });
}
