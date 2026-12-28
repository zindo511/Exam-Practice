import type { AttemptQuestion } from './api';

/** Đề bài dài hơn mức này thì đặt cạnh đáp án trên màn rộng, để không phải cuộn lên xuống. */
const LONG_CONTENT = 420;

/** Câu đúng sai có bốn ý đã cao sẵn, nên đề dài vừa là đã nên đặt cạnh. Đề ngắn thì để một cột, khỏi trống nửa bên trái. */
const LONG_TRUE_FALSE_CONTENT = 200;

/** Lựa chọn hiện ra không dài hơn mức này thì hai lựa chọn nằm gọn trên một hàng. */
const COMPACT_OPTION = 38;

/**
 * Bố cục câu trên màn rộng; màn hẹp luôn một cột (CSS quyết định theo bề rộng khung câu hỏi):
 * - `split`: đề và hình bên trái, đáp án bên phải. Cho câu có hình và câu có đề dài, vì đó là các câu cần nhìn đề
 *   và đáp án cùng lúc.
 * - `grid`: một cột, lựa chọn ngắn xếp hai cột A B / C D như đề giấy.
 * - `single`: một cột.
 */
export type QuestionLayout = 'split' | 'grid' | 'single';

type LayoutInput = Pick<AttemptQuestion, 'type' | 'content' | 'imageUrl' | 'options'>;

export function questionLayout(question: LayoutInput): QuestionLayout {
    const long = question.type === 'TRUE_FALSE' ? LONG_TRUE_FALSE_CONTENT : LONG_CONTENT;
    if (question.imageUrl !== null || visibleLength(question.content) > long) {
        return 'split';
    }
    const compact = question.type !== 'TRUE_FALSE'
        && question.options.length > 0
        && question.options.every((option) => !option.includes('\n') && visibleLength(option) <= COMPACT_OPTION);
    return compact ? 'grid' : 'single';
}

/**
 * Ước lượng số ký tự hiện ra trên một hàng: mỗi lệnh LaTeX như `\frac` tính một ký tự, bỏ dấu `$`, `**`, dấu code, ngoặc nhọn,
 * `^`, `_`. Hệ phương trình (`\begin{cases}`, các hàng cách nhau bằng `\\`) thì tính hàng dài nhất.
 */
export function visibleLength(text: string): number {
    const rows = text
        .replace(/\\(?:begin|end)\s*\{[^}]*\}/gu, '')
        .split('\\\\')
        .map((row) => row.replace(/\\[a-z]+/giu, '•').replace(/\*\*|[`${}^_&\\]/gu, '').trim().length);
    return Math.max(...rows);
}
