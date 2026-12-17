import { http } from '../../shared/http';
import type { PageResponse } from '../../shared/page';

/** Loại câu hỏi (ADR-0025, ADR-0033, ADR-0034). */
export type QuestionType = 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'SHORT_ANSWER';

/** Tên loại câu hiển thị cho người dùng. */
export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
    SINGLE_CHOICE: 'Trắc nghiệm',
    MULTIPLE_CHOICE: 'Nhiều đáp án',
    TRUE_FALSE: 'Đúng sai',
    SHORT_ANSWER: 'Trả lời ngắn',
};

export type Question = {
    id: number;
    type: QuestionType;
    content: string;
    /** Rỗng với câu trả lời ngắn; 4 ý với câu đúng sai. */
    options: string[];
    /** Vị trí đáp án đúng trong `options`, bắt đầu từ 0; chỉ có với câu trắc nghiệm một đáp án. */
    correctOption: number | null;
    /** Các vị trí đáp án đúng, đã sắp xếp; chỉ có với câu nhiều đáp án. */
    correctOptions: number[] | null;
    /** Đúng (`true`) hoặc sai của từng ý; chỉ có với câu đúng sai (ADR-0034). */
    correctFlags: boolean[] | null;
    /** Các đáp án chấp nhận được của câu trả lời ngắn; `null` với câu trắc nghiệm. */
    acceptedAnswers: string[] | null;
    /** Key ảnh, gửi lại khi sửa câu để giữ ảnh; `null` nếu không có ảnh. */
    imageKey: string | null;
    /** Đường dẫn hiện ảnh, không cần đăng nhập; `null` nếu không có ảnh. */
    imageUrl: string | null;
    /** Lời giải / giải thích đáp án (hỗ trợ LaTeX); `null` nếu chưa có. */
    explanation: string | null;
    createdAt: string;
    updatedAt: string;
};

/**
 * Câu gửi lên khi tạo hoặc sửa. Câu trắc nghiệm gửi `options` và `correctOption`; câu nhiều đáp án gửi `options` và
 * `correctOptions`; câu đúng sai gửi 4 ý trong `options` và `correctFlags`; câu trả lời ngắn gửi
 * `acceptedAnswers` và không gửi `options`. Sửa câu mà không gửi `imageKey` (hoặc gửi `null`) là bỏ ảnh.
 */
export type QuestionInput =
    | {
        type: 'SINGLE_CHOICE';
        content: string;
        options: string[];
        correctOption: number;
        imageKey?: string | null;
        explanation?: string | null;
    }
    | {
        type: 'MULTIPLE_CHOICE';
        content: string;
        options: string[];
        correctOptions: number[];
        imageKey?: string | null;
        explanation?: string | null;
    }
    | {
        type: 'TRUE_FALSE';
        content: string;
        options: string[];
        correctFlags: boolean[];
        imageKey?: string | null;
        explanation?: string | null;
    }
    | {
        type: 'SHORT_ANSWER';
        content: string;
        acceptedAnswers: string[];
        imageKey?: string | null;
        explanation?: string | null;
    };

/** Giống giới hạn của backend (ADR-0025). */
export const MAX_ACCEPTED_ANSWERS = 10;
export const MAX_ANSWER_LENGTH = 200;
export const MAX_EXPLANATION_LENGTH = 4000;
/** Câu đúng sai luôn có đúng 4 ý (ADR-0034). */
export const TRUE_FALSE_STATEMENTS = 4;
/** Nhãn ý của câu đúng sai, như đề thi THPT. */
export const STATEMENT_LABELS = 'abcd';

/** Ảnh vừa tải lên: `key` để gắn vào câu, `url` để xem trước. */
export type UploadedImage = { key: string; url: string };

/** Giống giới hạn của backend (ADR-0023). */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/svg+xml,.svg';

/** Backend xét loại ảnh theo nội dung file; sai thì báo `IMAGE_TYPE_NOT_SUPPORTED`, quá cỡ báo `PAYLOAD_TOO_LARGE`. */
export function uploadImage(file: File): Promise<UploadedImage> {
    const form = new FormData();
    form.append('file', file);
    return http.post('/api/design/images', form);
}

export const PAGE_SIZE = 20;

/**
 * Lọc ngân hàng câu hỏi. `type` rỗng là mọi loại; `unused` chỉ lấy câu chưa nằm trong đề nào đang dùng (đề đã
 * lưu trữ không tính).
 */
export type QuestionFilter = { type?: QuestionType | null; unused?: boolean };

/** Câu hỏi của giáo viên, mới nhất trước. `keyword` rỗng thì không lọc; các điều kiện ghép bằng "và". */
export function listQuestions(
    page: number,
    keyword: string,
    filter: QuestionFilter = {},
    size: number = PAGE_SIZE,
): Promise<PageResponse<Question>> {
    const params = new URLSearchParams({ page: String(page), size: String(size) });
    if (keyword !== '') {
        params.set('keyword', keyword);
    }
    if (filter.type != null) {
        params.set('type', filter.type);
    }
    if (filter.unused === true) {
        params.set('unused', 'true');
    }
    return http.get(`/api/design/questions?${params}`);
}

/** Số câu trong ngân hàng của giáo viên; lấy trang một câu để đọc tổng. */
export function countQuestions(): Promise<number> {
    return listQuestions(0, '', {}, 1).then((page) => page.totalElements);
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

/**
 * Trùng là cùng nội dung và cùng lựa chọn, không tính thứ tự lựa chọn và hoa thường; backend quyết định. Câu trả
 * lời ngắn gửi `options` rỗng.
 */
export function findDuplicates(questions: { content: string; options: string[] }[]): Promise<DuplicateResult[]> {
    return http.post('/api/design/questions/duplicates', { questions });
}
