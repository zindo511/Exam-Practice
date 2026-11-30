/**
 * Tách đoạn text giáo viên dán vào thành từng câu hỏi trắc nghiệm. Định dạng:
 *
 * ```
 * Câu 1: Nội dung câu hỏi (có thể nhiều dòng)
 * A. Lựa chọn thứ nhất
 * B. Lựa chọn thứ hai
 * Đáp án: B
 * ```
 *
 * - Các câu cách nhau bằng ít nhất một dòng trống.
 * - Tiền tố "Câu 1:", "Câu 1.", "1." hay "1)" ở đầu câu có hoặc không đều được, sẽ bị bỏ.
 * - Lựa chọn bắt đầu bằng chữ cái A–F rồi dấu chấm hoặc ngoặc: "A.", "a)", theo đúng thứ tự A, B, C…
 *   Dòng không có chữ cái nằm sau một lựa chọn được nối vào lựa chọn đó (lựa chọn dài bị xuống dòng).
 * - Dòng "Đáp án: C" (hoặc "ĐA: C") cho biết đáp án đúng.
 *
 * Giới hạn giống backend: 2–6 lựa chọn, nội dung tối đa 2000 ký tự, mỗi lựa chọn tối đa 500 ký tự.
 */

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;
export const MAX_CONTENT_LENGTH = 2000;
export const MAX_OPTION_LENGTH = 500;

const LETTERS = 'ABCDEF';

/** Một câu đọc được; `errors` rỗng thì gửi lên được. */
export type ParsedQuestion = {
    /** Dòng đầu của câu trong đoạn text, bắt đầu từ 1, để báo lỗi đúng chỗ. */
    line: number;
    content: string;
    options: string[];
    /** Vị trí đáp án đúng, bắt đầu từ 0; `null` nếu chưa có hoặc không hợp lệ. */
    correctOption: number | null;
    errors: string[];
};

/**
 * Số câu ở đầu dòng nội dung: "Câu 1:", "Câu 1." hoặc số đứng một mình "1.", "3)". Số đứng một mình
 * phải có khoảng trắng sau dấu (hoặc hết dòng), để nội dung như "3.14 có phải số pi?" không bị cắt thành
 * "14 có phải…".
 */
const NUMBER_PREFIX = /^(?:câu\s*\d+\s*[:.)]?\s*|\d+\s*[:.)](?:\s+|$))/iu;
const OPTION_LINE = /^([a-f])\s*[.)]\s*(.*)$/iu;
const ANSWER_LINE = /^(?:đáp\s*án|đa)\s*[:.]?\s*([a-z])\s*\.?$/iu;

export function parseQuestions(text: string): ParsedQuestion[] {
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    const blocks: { start: number; lines: string[] }[] = [];
    let current: { start: number; lines: string[] } | null = null;

    lines.forEach((raw, index) => {
        const line = raw.trim();
        if (line === '') {
            current = null;
            return;
        }
        if (current === null) {
            current = { start: index + 1, lines: [] };
            blocks.push(current);
        }
        current.lines.push(line);
    });

    return blocks.map((block) => parseBlock(block.start, block.lines));
}

function parseBlock(start: number, lines: string[]): ParsedQuestion {
    const errors: string[] = [];
    const contentLines: string[] = [];
    const options: string[] = [];
    let answerLetter: string | null = null;

    lines.forEach((line, offset) => {
        const lineNumber = start + offset;
        const answer = ANSWER_LINE.exec(line);
        if (answer !== null) {
            if (answerLetter !== null) {
                errors.push(`Dòng ${lineNumber}: có nhiều hơn một dòng Đáp án.`);
            }
            answerLetter = answer[1]!.toUpperCase();
            return;
        }
        if (answerLetter !== null) {
            errors.push(`Dòng ${lineNumber}: không được có nội dung sau dòng Đáp án.`);
            return;
        }
        // Dòng đầu luôn là nội dung, kể cả khi trông giống lựa chọn ("A. ..."), để không mất câu hỏi.
        const option = offset === 0 ? null : OPTION_LINE.exec(line);
        if (option !== null) {
            const letter = option[1]!.toUpperCase();
            const expected = LETTERS[options.length];
            if (letter !== expected) {
                errors.push(`Dòng ${lineNumber}: lựa chọn phải theo thứ tự A, B, C…; ở đây cần ${expected ?? 'tối đa F'} nhưng gặp ${letter}.`);
            }
            options.push(option[2]!.trim());
            return;
        }
        if (options.length > 0) {
            // Lựa chọn dài bị xuống dòng: nối vào lựa chọn trước.
            options[options.length - 1] = `${options[options.length - 1]} ${line}`;
            return;
        }
        contentLines.push(offset === 0 ? line.replace(NUMBER_PREFIX, '') : line);
    });

    const content = contentLines.join('\n').trim();
    if (content === '') {
        errors.push('Thiếu nội dung câu hỏi.');
    } else if (content.length > MAX_CONTENT_LENGTH) {
        errors.push(`Nội dung dài quá ${MAX_CONTENT_LENGTH} ký tự.`);
    }
    if (options.length < MIN_OPTIONS) {
        errors.push(`Cần ít nhất ${MIN_OPTIONS} lựa chọn (A., B., …).`);
    } else if (options.length > MAX_OPTIONS) {
        errors.push(`Tối đa ${MAX_OPTIONS} lựa chọn.`);
    }
    options.forEach((option, index) => {
        if (option === '') {
            errors.push(`Lựa chọn ${LETTERS[index] ?? index + 1} đang trống.`);
        } else if (option.length > MAX_OPTION_LENGTH) {
            errors.push(`Lựa chọn ${LETTERS[index] ?? index + 1} dài quá ${MAX_OPTION_LENGTH} ký tự.`);
        }
    });

    let correctOption: number | null = null;
    if (answerLetter === null) {
        errors.push('Thiếu dòng "Đáp án: …".');
    } else {
        const index = LETTERS.indexOf(answerLetter);
        if (index === -1 || index >= options.length) {
            errors.push(`Đáp án ${answerLetter} không có trong các lựa chọn.`);
        } else {
            correctOption = index;
        }
    }

    return { line: start, content, options, correctOption, errors };
}
