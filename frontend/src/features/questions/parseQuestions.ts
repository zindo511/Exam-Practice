import type { QuestionType } from './api';

/**
 * Tách đoạn text giáo viên dán vào thành từng câu hỏi. Định dạng câu trắc nghiệm:
 *
 * ```
 * Câu 1: Nội dung câu hỏi (có thể nhiều dòng)
 * A. Lựa chọn thứ nhất
 * B. Lựa chọn thứ hai
 * Đáp án: B
 * ```
 *
 * Dòng đáp án có nhiều chữ cái là câu nhiều đáp án (ADR-0033): "Đáp án: A, C", "Đáp án: A C" hoặc "Đáp án: AC".
 *
 * Câu trả lời ngắn (ADR-0025) là khối không có dòng lựa chọn nào; dòng đáp án ghi đáp án chấp nhận được, nhiều
 * đáp án cách nhau bằng `|`:
 *
 * ```
 * Câu 2: Thủ đô của Việt Nam là thành phố nào?
 * Đáp án: Hà Nội | Ha Noi
 * ```
 *
 * - Các câu cách nhau bằng ít nhất một dòng trống.
 * - Tiền tố "Câu 1:", "Câu 1.", "1." hay "1)" ở đầu câu có hoặc không đều được, sẽ bị bỏ.
 * - Lựa chọn bắt đầu bằng chữ cái A–F rồi dấu chấm hoặc ngoặc: "A.", "a)", theo đúng thứ tự A, B, C…
 *   Dòng không có chữ cái nằm sau một lựa chọn được nối vào lựa chọn đó (lựa chọn dài bị xuống dòng).
 * - Dòng "Đáp án: C" (hoặc "ĐA: C") cho biết đáp án đúng. Đáp án của câu trả lời ngắn phải có dấu hai chấm sau
 *   "Đáp án" / "ĐA", để dòng nội dung như "Đa dạng sinh học là gì?" không bị đọc nhầm.
 *
 * Giới hạn giống backend: 2–6 lựa chọn, nội dung tối đa 2000 ký tự, mỗi lựa chọn tối đa 500 ký tự; 1–10 đáp án
 * chấp nhận được, mỗi đáp án tối đa 200 ký tự.
 */

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;
export const MAX_CONTENT_LENGTH = 2000;
export const MAX_OPTION_LENGTH = 500;
export const MAX_ACCEPTED_ANSWERS = 10;
export const MAX_ANSWER_LENGTH = 200;
export const MAX_EXPLANATION_LENGTH = 4000;

const LETTERS = 'ABCDEF';

/** Một câu đọc được; `errors` rỗng thì gửi lên được. */
export type ParsedQuestion = {
    /** Dòng đầu của câu trong đoạn text, bắt đầu từ 1, để báo lỗi đúng chỗ. */
    line: number;
    /** Có dòng lựa chọn là trắc nghiệm (nhiều chữ cái đáp án là nhiều đáp án), không có là trả lời ngắn. */
    type: QuestionType;
    content: string;
    /** Rỗng với câu trả lời ngắn. */
    options: string[];
    /** Vị trí đáp án đúng, bắt đầu từ 0; `null` nếu chưa có, không hợp lệ, hoặc là câu trả lời ngắn. */
    correctOption: number | null;
    /** Các vị trí đáp án đúng, đã sắp xếp; chỉ có với câu nhiều đáp án. */
    correctOptions: number[] | null;
    /** Các đáp án chấp nhận được của câu trả lời ngắn; rỗng với câu trắc nghiệm. */
    acceptedAnswers: string[];
    /** Lời giải / giải thích đáp án (không bắt buộc); `null` nếu không có dòng Lời giải / Giải thích. */
    explanation: string | null;
    errors: string[];
};

/**
 * Số câu ở đầu dòng nội dung: "Câu 1:", "Câu 1." hoặc số đứng một mình "1.", "3)". Số đứng một mình
 * phải có khoảng trắng sau dấu (hoặc hết dòng), để nội dung như "3.14 có phải số pi?" không bị cắt thành
 * "14 có phải…".
 */
const NUMBER_PREFIX = /^(?:câu\s*\d+\s*[:.)]?\s*|\d+\s*[:.)](?:\s+|$))/iu;
const OPTION_LINE = /^([a-f])\s*[.)]\s*(.*)$/iu;
/** "Đáp án: C", "ĐA C", "đáp án. b." — một chữ cái, như trước khi có câu trả lời ngắn. */
const ANSWER_LETTER_LINE = /^(?:đáp\s*án|đa)\s*[:.]?\s*([a-z])\s*\.?$/iu;
/** "Đáp án: Hà Nội | Ha Noi" — phải có dấu hai chấm. */
const ANSWER_TEXT_LINE = /^(?:đáp\s*án|đa)\s*:\s*(.+)$/iu;
/** "Lời giải: ..." hoặc "Giải thích: ..." (phải có dấu hai chấm để không nhầm với text thường). */
const EXPLANATION_LINE = /^(?:lời\s*giải|giải\s*thích)\s*:\s*(.*)$/iu;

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

/** Đáp án ghi sau "Đáp án:" của một dòng; `null` nếu dòng không phải dòng đáp án. */
function answerOf(line: string, offset: number): string | null {
    const letter = ANSWER_LETTER_LINE.exec(line);
    if (letter !== null) {
        return letter[1]!.toUpperCase();
    }
    // Dòng đầu luôn là nội dung, để câu hỏi như "Đáp án: ..." ở dòng đầu không bị mất.
    const text = offset === 0 ? null : ANSWER_TEXT_LINE.exec(line);
    return text === null ? null : text[1]!.trim();
}

function parseBlock(start: number, lines: string[]): ParsedQuestion {
    const errors: string[] = [];
    const contentLines: string[] = [];
    const options: string[] = [];
    let answerText: string | null = null;
    let explanationLines: string[] | null = null;

    lines.forEach((line, offset) => {
        const lineNumber = start + offset;
        if (explanationLines !== null) {
            explanationLines.push(line);
            return;
        }
        const answer = answerOf(line, offset);
        if (answer !== null) {
            if (answerText !== null) {
                errors.push(`Dòng ${lineNumber}: có nhiều hơn một dòng Đáp án.`);
            }
            answerText = answer;
            return;
        }
        if (answerText !== null) {
            const match = EXPLANATION_LINE.exec(line);
            if (match !== null) {
                const first = match[1]!.trim();
                explanationLines = first === '' ? [] : [first];
                return;
            }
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
    if (answerText === null) {
        errors.push('Thiếu dòng "Đáp án: …".');
    }

    const rawExplanation = explanationLines === null ? '' : (explanationLines as string[]).join('\n').trim();
    const explanation = rawExplanation === '' ? null : rawExplanation;
    if (explanation !== null && explanation.length > MAX_EXPLANATION_LENGTH) {
        errors.push(`Lời giải dài quá ${MAX_EXPLANATION_LENGTH} ký tự.`);
    }

    if (options.length === 0) {
        const acceptedAnswers = answerText === null ? [] : shortAnswers(answerText, errors);
        return {
            line: start,
            type: 'SHORT_ANSWER',
            content,
            options,
            correctOption: null,
            correctOptions: null,
            acceptedAnswers,
            explanation,
            errors,
        };
    }
    const correct = choiceAnswer(options, answerText, errors);
    const multiple = correct !== null && correct.length > 1;
    return {
        line: start,
        type: multiple ? 'MULTIPLE_CHOICE' : 'SINGLE_CHOICE',
        content,
        options,
        correctOption: correct === null || multiple ? null : correct[0]!,
        correctOptions: multiple ? correct : null,
        acceptedAnswers: [],
        explanation,
        errors,
    };
}

/**
 * Kiểm tra các lựa chọn và đáp án của câu trắc nghiệm; trả về các vị trí đáp án đúng (không trùng, đã sắp xếp) nếu
 * hợp lệ. Chữ cái cách nhau bằng dấu phẩy, chấm phẩy, khoảng trắng, hoặc viết liền ("AC").
 */
function choiceAnswer(options: string[], answerText: string | null, errors: string[]): number[] | null {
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
    if (answerText === null) {
        return null;
    }
    let letters = answerText.replace(/\.$/u, '').trim().toUpperCase().split(/[\s,;]+/u).filter((l) => l !== '');
    if (letters.length === 1 && /^[A-Z]+$/u.test(letters[0]!)) {
        letters = [...letters[0]!];
    }
    const indexes = letters.map((letter) => (letter.length === 1 ? LETTERS.indexOf(letter) : -1));
    if (indexes.length === 0 || indexes.some((index) => index === -1 || index >= options.length)) {
        errors.push(`Đáp án ${answerText} không có trong các lựa chọn.`);
        return null;
    }
    return [...new Set(indexes)].sort((a, b) => a - b);
}

/** Tách các đáp án chấp nhận được, cách nhau bằng `|`; bỏ đáp án rỗng. */
function shortAnswers(answerText: string, errors: string[]): string[] {
    const answers = answerText.split('|').map((answer) => answer.trim()).filter((answer) => answer !== '');
    if (answers.length === 0) {
        errors.push('Thiếu đáp án sau "Đáp án:".');
    } else if (answers.length > MAX_ACCEPTED_ANSWERS) {
        errors.push(`Tối đa ${MAX_ACCEPTED_ANSWERS} đáp án.`);
    }
    answers.forEach((answer, index) => {
        if (answer.length > MAX_ANSWER_LENGTH) {
            errors.push(`Đáp án ${index + 1} dài quá ${MAX_ANSWER_LENGTH} ký tự.`);
        }
    });
    return answers;
}
