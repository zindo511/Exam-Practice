import { http } from '../../shared/http';
import type { PageResponse } from '../../shared/page';

export type Question = {
    id: number;
    content: string;
    options: string[];
    /** Vị trí đáp án đúng trong `options`, bắt đầu từ 0. */
    correctOption: number;
    createdAt: string;
    updatedAt: string;
};

export type QuestionInput = Pick<Question, 'content' | 'options' | 'correctOption'>;

export const PAGE_SIZE = 20;

/** Câu hỏi của giáo viên, mới nhất trước. `keyword` rỗng thì không lọc. */
export function listQuestions(page: number, keyword: string): Promise<PageResponse<Question>> {
    const params = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
    if (keyword !== '') {
        params.set('keyword', keyword);
    }
    return http.get(`/api/design/questions?${params}`);
}

/** Câu đã lưu trữ hoặc của giáo viên khác báo `QUESTION_NOT_FOUND`. */
export function getQuestion(id: number): Promise<Question> {
    return http.get(`/api/design/questions/${id}`);
}

export function createQuestion(input: QuestionInput): Promise<Question> {
    return http.post('/api/design/questions', input);
}

export function updateQuestion(id: number, input: QuestionInput): Promise<Question> {
    return http.put(`/api/design/questions/${id}`, input);
}

/** Backend chỉ lưu trữ, không xóa hẳn. Câu đang nằm trong đề thì báo `QUESTION_IN_USE`. */
export function deleteQuestion(id: number): Promise<void> {
    return http.delete(`/api/design/questions/${id}`);
}

/**
 * Lưu nhiều câu trong một transaction (tối đa 100): lưu hết hoặc không lưu câu nào. Trả về các câu
 * vừa tạo theo đúng thứ tự gửi lên.
 */
export function createQuestions(inputs: QuestionInput[]): Promise<Question[]> {
    return http.post('/api/design/questions/batch', { questions: inputs });
}

/**
 * Một câu sắp nhập bị trùng: `existing` là câu có sẵn trong ngân hàng, hoặc `duplicateOf` là vị trí (từ 0) câu
 * đứng trước trong cùng đoạn dán. Câu không trùng thì không có trong danh sách.
 */
export type DuplicateResult = { index: number; existing: Question | null; duplicateOf: number | null };

/** Trùng là cùng nội dung và cùng lựa chọn, không tính thứ tự lựa chọn và hoa thường; backend quyết định. */
export function findDuplicates(questions: { content: string; options: string[] }[]): Promise<DuplicateResult[]> {
    return http.post('/api/design/questions/duplicates', { questions });
}
