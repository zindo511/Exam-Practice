import type { AttemptQuestion } from './api';

/** Đề bài dài hơn mức này thì đặt cạnh đáp án trên màn rộng, để không phải cuộn lên xuống. */
const LONG_CONTENT = 420;

/** Lựa chọn hiện ra không dài hơn mức này thì hai lựa chọn nằm gọn trên một hàng. */
const COMPACT_OPTION = 38;

/**
 * Bố cục câu trên màn rộng; màn hẹp luôn một cột (CSS quyết định theo bề rộng khung câu hỏi):
 * - `split`: đề và hình bên trái, đáp án bên phải. Cho câu có hình, câu đúng sai và câu có đề dài, vì đó là các câu
 *   cần nhìn đề và đáp án cùng lúc.
 * - `grid`: một cột, lựa chọn ngắn xếp hai cột A B / C D như đề giấy.
 * - `single`: một cột.
 */
export type QuestionLayout = 'split' | 'grid' | 'single';

type LayoutInput = Pick<AttemptQuestion, 'type' | 'content' | 'imageUrl' | 'options'>;

export function questionLayout(question: LayoutInput): QuestionLayout {
    if (question.imageUrl !== null || question.type === 'TRUE_FALSE' || visibleLength(question.content) > LONG_CONTENT) {
        return 'split';
    }
    const compact = question.options.length > 0
        && question.options.every((option) => !option.includes('\n') && visibleLength(option) <= COMPACT_OPTION);
    return compact ? 'grid' : 'single';
}

/** Ước lượng số ký tự hiện ra: mỗi lệnh LaTeX như `\frac` tính một ký tự, bỏ dấu `$`, ngoặc nhọn, `^`, `_`. */
export function visibleLength(text: string): number {
    return text.replace(/\\[a-z]+/giu, '•').replace(/[${}^_\\]/gu, '').trim().length;
}
