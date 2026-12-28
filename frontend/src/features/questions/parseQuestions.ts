import { TRUE_FALSE_STATEMENTS, type Difficulty, type QuestionType } from './api';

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
 * Câu đúng sai (ADR-0034) có đúng 4 ý a), b), c), d); dòng đáp án ghi Đ hoặc S cho từng ý theo thứ tự:
 *
 * ```
 * Câu 3: Cho hàm số $f(x) = x^2$.
 * a) $f(1) = 1$
 * b) $f$ đồng biến trên $\mathbb{R}$
 * c) $f(-x) = f(x)$
 * d) $f(x) \ge 0$ với mọi $x$
 * Đáp án: Đ S Đ Đ
 * ```
 *
 * Đáp án đúng sai viết "Đ S Đ Đ", "Đ, S, Đ, Đ", "ĐSĐĐ" hoặc "Đúng Sai Đúng Đúng" đều được.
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
 * - Thụt đầu dòng trong nội dung và lời giải được giữ nguyên, để dán được đoạn code.
 * - Đoạn nằm giữa hai dòng ``` là khối code: được có dòng trống, và các dòng bên trong không bị đọc thành lựa chọn hay
 *   đáp án. Dùng được trong nội dung và lời giải, không dùng trong lựa chọn.
 * - Lựa chọn bắt đầu bằng chữ cái A–F rồi dấu chấm hoặc ngoặc: "A.", "a)", theo đúng thứ tự A, B, C…
 *   Dòng không có chữ cái nằm sau một lựa chọn được nối vào lựa chọn đó (lựa chọn dài bị xuống dòng).
 * - Dòng "Đáp án: C" (hoặc "ĐA: C") cho biết đáp án đúng. Đáp án của câu trả lời ngắn phải có dấu hai chấm sau
 *   "Đáp án" / "ĐA", để dòng nội dung như "Đa dạng sinh học là gì?" không bị đọc nhầm.
 *
 * - Dòng "Mức độ: Biết" (không bắt buộc, ADR-0035) đặt sau dòng đáp án, trước hoặc sau lời giải. Ghi "Biết",
 *   "Hiểu", "Vận dụng", hoặc "Nhận biết", "Thông hiểu", viết tắt "NB", "TH", "VD"; không phân biệt hoa thường. Câu
 *   không ghi thì lấy mức độ chung của cả lô.
 *
 * Lựa chọn chỉ có hình thì để trống sau chữ cái ("A."), rồi gắn hình ở phần xem trước (ADR-0036).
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

/** Một câu đọc được; `errors` rỗng và không còn {@link blankOptionErrors} thì gửi lên được. */
export type ParsedQuestion = {
    /** Dòng đầu của câu trong đoạn text, bắt đầu từ 1, để báo lỗi đúng chỗ. */
    line: number;
    /**
     * Có dòng lựa chọn là trắc nghiệm (nhiều chữ cái đáp án là nhiều đáp án, đáp án Đ/S là đúng sai), không có là trả
     * lời ngắn.
     */
    type: QuestionType;
    content: string;
    /** Rỗng với câu trả lời ngắn; các ý với câu đúng sai. */
    options: string[];
    /** Vị trí đáp án đúng, bắt đầu từ 0; `null` nếu chưa có, không hợp lệ, hoặc là câu trả lời ngắn. */
    correctOption: number | null;
    /** Các vị trí đáp án đúng, đã sắp xếp; chỉ có với câu nhiều đáp án. */
    correctOptions: number[] | null;
    /** Đúng sai của từng ý; chỉ có với câu đúng sai đọc được đáp án. */
    correctFlags: boolean[] | null;
    /** Các đáp án chấp nhận được của câu trả lời ngắn; rỗng với câu trắc nghiệm. */
    acceptedAnswers: string[];
    /** Lời giải / giải thích đáp án (không bắt buộc); `null` nếu không có dòng Lời giải / Giải thích. */
    explanation: string | null;
    /** Mức độ ghi ở dòng "Mức độ: …"; `null` nếu không ghi hoặc ghi sai (khi đó có lỗi). */
    difficulty: Difficulty | null;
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
/** Một ý đáp án đúng sai: "Đ", "S", "Đúng", "Sai". */
const FLAG_WORD = /^(?:đúng|đ|sai|s)$/iu;
/** "ĐSĐĐ" viết liền. */
const FLAG_LETTERS = /^[đs]+$/iu;
/** "Lời giải: ..." hoặc "Giải thích: ..." (phải có dấu hai chấm để không nhầm với text thường). */
const EXPLANATION_LINE = /^(?:lời\s*giải|giải\s*thích)\s*:\s*(.*)$/iu;
/** "Mức độ: Hiểu" (phải có dấu hai chấm). */
const DIFFICULTY_LINE = /^mức\s*độ\s*:\s*(.*)$/iu;
/** Cách ghi mức độ được chấp nhận, đã viết thường và gộp khoảng trắng. */
const DIFFICULTY_WORDS: Record<string, Difficulty> = {
    'biết': 'KNOW',
    'nhận biết': 'KNOW',
    'nb': 'KNOW',
    'hiểu': 'UNDERSTAND',
    'thông hiểu': 'UNDERSTAND',
    'th': 'UNDERSTAND',
    'vận dụng': 'APPLY',
    'vd': 'APPLY',
};

/** Dòng mở khối code, có thể kèm tên ngôn ngữ; dòng đóng chỉ có ba dấu. */
const CODE_OPEN = /^\s*```[^`]*$/u;
const CODE_CLOSE = /^\s*```\s*$/u;

/** Một dòng của đoạn dán; `code` là nằm trong khối code, kể cả dòng mở và dòng đóng. */
type Line = { text: string; code: boolean };

/** Mức độ ghi sau "Mức độ:"; `null` nếu không nhận ra. */
export function parseDifficulty(text: string): Difficulty | null {
    const key = text.normalize('NFC').replace(/\.$/u, '').trim().toLowerCase().replace(/\s+/gu, ' ');
    return DIFFICULTY_WORDS[key] ?? null;
}

export function parseQuestions(text: string): ParsedQuestion[] {
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    const inCode = markCode(lines);
    const blocks: { start: number; lines: Line[] }[] = [];
    let current: { start: number; lines: Line[] } | null = null;

    lines.forEach((raw, index) => {
        const code = inCode[index]!;
        // Giữ thụt đầu dòng để đoạn code trong đề không bị ép thẳng lề; tab tính là 4 dấu cách.
        const line = raw.trimEnd().replace(/^\s+/u, (indent) => indent.replace(/\t/gu, '    '));
        if (line === '' && !code) {
            current = null;
            return;
        }
        if (current === null) {
            current = { start: index + 1, lines: [] };
            blocks.push(current);
        }
        current.lines.push({ text: line, code });
    });

    return blocks.map((block) => parseBlock(block.start, removeCommonIndent(block.lines)));
}

/**
 * Đánh dấu các dòng thuộc khối code có đủ dòng mở và dòng đóng. Tìm dòng đóng thì dừng ở dòng "Đáp án:", để quên đóng
 * khối ở một câu không nuốt luôn các câu sau.
 */
function markCode(lines: string[]): boolean[] {
    const marks = lines.map(() => false);
    for (let i = 0; i < lines.length; i++) {
        if (!CODE_OPEN.test(lines[i]!)) {
            continue;
        }
        const end = lines.findIndex((line, k) => k > i && (CODE_CLOSE.test(line) || ANSWER_TEXT_LINE.test(line.trim())));
        if (end !== -1 && CODE_CLOSE.test(lines[end]!)) {
            marks.fill(true, i, end + 1);
            i = end;
        }
    }
    return marks;
}

/** Bỏ phần thụt chung của cả khối, để câu được dán lùi vào đều nhau không bị thừa khoảng trắng. */
function removeCommonIndent(lines: Line[]): Line[] {
    const common = Math.min(...lines
        .filter((line) => line.text !== '')
        .map((line) => line.text.length - line.text.trimStart().length));
    return lines.map((line) => ({ ...line, text: line.text.slice(common) }));
}

/**
 * Lỗi của các lựa chọn, các ý để trống chữ mà chưa có hình (ADR-0036). Tách khỏi `errors` vì hình gắn ở phần xem trước,
 * không nằm trong đoạn text.
 */
export function blankOptionErrors(question: ParsedQuestion, hasImage: (index: number) => boolean): string[] {
    return question.options.flatMap((option, index) => {
        if (option !== '' || hasImage(index)) {
            return [];
        }
        const label = question.type === 'TRUE_FALSE'
            ? `Ý ${'abcdef'[index] ?? index + 1}`
            : `Lựa chọn ${LETTERS[index] ?? index + 1}`;
        return [`${label} đang trống: ghi chữ hoặc thêm hình.`];
    });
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

function parseBlock(start: number, lines: Line[]): ParsedQuestion {
    const errors: string[] = [];
    const contentLines: string[] = [];
    const options: string[] = [];
    let answerText: string | null = null;
    let explanationLines: string[] | null = null;
    let difficultyText: string | null = null;
    let codeInOption = false;

    lines.forEach(({ text: indented, code }, offset) => {
        // Nhận dạng dòng thì bỏ thụt; chỉ nội dung và lời giải giữ thụt.
        const line = indented.trim();
        const lineNumber = start + offset;
        if (code && answerText === null) {
            if (options.length === 0) {
                contentLines.push(indented);
            } else if (!codeInOption) {
                codeInOption = true;
                errors.push(`Dòng ${lineNumber}: khối code chỉ đặt được trong nội dung câu hỏi hoặc lời giải, không đặt trong lựa chọn.`);
            }
            return;
        }
        if (code && explanationLines !== null) {
            explanationLines.push(indented);
            return;
        }
        if (!code && CODE_OPEN.test(line)) {
            errors.push(`Dòng ${lineNumber}: khối code thiếu dòng đóng \`\`\`.`);
        }
        // Dòng mức độ chỉ đọc sau dòng đáp án, kể cả khi đang ở trong lời giải nhiều dòng.
        const level = answerText === null ? null : DIFFICULTY_LINE.exec(line);
        if (level !== null) {
            if (difficultyText !== null) {
                errors.push(`Dòng ${lineNumber}: có nhiều hơn một dòng Mức độ.`);
            }
            difficultyText = level[1]!.trim();
            return;
        }
        if (explanationLines !== null) {
            explanationLines.push(indented);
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
            options[options.length - 1] = `${options[options.length - 1]} ${line}`.trim();
            return;
        }
        contentLines.push(offset === 0 ? line.replace(NUMBER_PREFIX, '') : indented);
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

    // Gán trong forEach nên TypeScript không thấy; ép kiểu như với explanationLines.
    const levelText = difficultyText as string | null;
    const difficulty = levelText === null ? null : parseDifficulty(levelText);
    if (levelText !== null && difficulty === null) {
        errors.push(`Mức độ "${levelText}" không hợp lệ: ghi Biết, Hiểu hoặc Vận dụng.`);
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
            correctFlags: null,
            acceptedAnswers,
            explanation,
            difficulty,
            errors,
        };
    }
    const flags = answerText === null ? null : trueFalseFlags(answerText);
    if (flags !== null) {
        return {
            line: start,
            type: 'TRUE_FALSE',
            content,
            options,
            correctOption: null,
            correctOptions: null,
            correctFlags: checkTrueFalse(options, flags, answerText!, errors),
            acceptedAnswers: [],
            explanation,
            difficulty,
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
        correctFlags: null,
        acceptedAnswers: [],
        explanation,
        difficulty,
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
        if (option.length > MAX_OPTION_LENGTH) {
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

/**
 * Đọc đáp án đúng sai: các chữ Đ / S / Đúng / Sai cách nhau bằng dấu phẩy, chấm phẩy, khoảng trắng, hoặc Đ / S viết
 * liền. `null` nếu dòng đáp án không phải kiểu này (khi đó là câu trắc nghiệm).
 */
function trueFalseFlags(answerText: string): boolean[] | null {
    let words = answerText.replace(/\.$/u, '').trim().split(/[\s,;]+/u).filter((word) => word !== '');
    if (words.length === 1 && FLAG_LETTERS.test(words[0]!)) {
        words = [...words[0]!];
    }
    if (words.length < 2 || !words.every((word) => FLAG_WORD.test(word))) {
        return null;
    }
    return words.map((word) => word.toLowerCase().startsWith('đ'));
}

/** Kiểm tra các ý và đáp án của câu đúng sai; trả về đáp án nếu hợp lệ. */
function checkTrueFalse(statements: string[], flags: boolean[], answerText: string, errors: string[]): boolean[] | null {
    if (statements.length !== TRUE_FALSE_STATEMENTS) {
        errors.push(`Câu đúng sai cần đúng ${TRUE_FALSE_STATEMENTS} ý a), b), c), d).`);
    }
    statements.forEach((statement, index) => {
        if (statement.length > MAX_OPTION_LENGTH) {
            errors.push(`Ý ${'abcdef'[index] ?? index + 1} dài quá ${MAX_OPTION_LENGTH} ký tự.`);
        }
    });
    if (flags.length !== TRUE_FALSE_STATEMENTS) {
        errors.push(`Đáp án ${answerText} phải có đúng ${TRUE_FALSE_STATEMENTS} chữ Đ hoặc S.`);
        return null;
    }
    return flags;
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
