import type { Question, QuestionInput } from '../questions/api';
import type { AnswerKeyInput, SessionQuestion } from './api';

/**
 * Câu gốc trong ngân hàng còn giống bản trong kỳ thi không: cùng loại, nội dung, lựa chọn và hình của lựa chọn. Chỉ khi giống mới
 * sửa luôn câu gốc, để không gán đáp án vào lựa chọn đã bị sửa hay đổi chỗ (ADR-0027).
 */
export function sameAsBank(question: SessionQuestion, bank: Question): boolean {
    return bank.type === question.type
        && bank.content === question.content
        && bank.options.length === question.options.length
        && bank.options.every((option, index) => option === question.options[index])
        && sameImages(bank.optionImageUrls, question.optionImageUrls);
}

/** Hình của từng lựa chọn giống nhau (ADR-0036); không có hình nào thì là `null` ở cả hai. */
function sameImages(a: (string | null)[] | null, b: (string | null)[] | null): boolean {
    if (a === null || b === null) {
        return a === b;
    }
    return a.length === b.length && a.every((url, index) => url === b[index]);
}

/** Câu gốc với đáp án mới, các phần khác (nội dung, lựa chọn, hình của câu và lựa chọn, lời giải, phân loại) giữ nguyên. */
export function bankInput(bank: Question, key: AnswerKeyInput): QuestionInput {
    return { ...keyFields(bank, key), topicId: bank.topicId, difficulty: bank.difficulty };
}

function keyFields(bank: Question, key: AnswerKeyInput): QuestionInput {
    if ('acceptedAnswers' in key) {
        return {
            type: 'SHORT_ANSWER',
            content: bank.content,
            acceptedAnswers: key.acceptedAnswers,
            imageKey: bank.imageKey,
            explanation: bank.explanation,
        };
    }
    if ('correctFlags' in key) {
        return {
            type: 'TRUE_FALSE',
            content: bank.content,
            options: bank.options,
            correctFlags: key.correctFlags,
            imageKey: bank.imageKey,
            optionImageKeys: bank.optionImageKeys,
            explanation: bank.explanation,
        };
    }
    if ('correctOptions' in key) {
        return {
            type: 'MULTIPLE_CHOICE',
            content: bank.content,
            options: bank.options,
            correctOptions: key.correctOptions,
            imageKey: bank.imageKey,
            optionImageKeys: bank.optionImageKeys,
            explanation: bank.explanation,
        };
    }
    return {
        type: 'SINGLE_CHOICE',
        content: bank.content,
        options: bank.options,
        correctOption: key.correctOption,
        imageKey: bank.imageKey,
        optionImageKeys: bank.optionImageKeys,
        explanation: bank.explanation,
    };
}

/** Câu gốc với lời giải mới, giữ nguyên nội dung, lựa chọn, đáp án đúng, hình và phân loại. */
export function bankExplanationInput(bank: Question, explanation: string | null): QuestionInput {
    return { ...explanationFields(bank, explanation), topicId: bank.topicId, difficulty: bank.difficulty };
}

function explanationFields(bank: Question, explanation: string | null): QuestionInput {
    if (bank.type === 'SHORT_ANSWER') {
        return {
            type: 'SHORT_ANSWER',
            content: bank.content,
            acceptedAnswers: bank.acceptedAnswers ?? [],
            imageKey: bank.imageKey,
            explanation,
        };
    }
    if (bank.type === 'MULTIPLE_CHOICE') {
        return {
            type: 'MULTIPLE_CHOICE',
            content: bank.content,
            options: bank.options,
            correctOptions: bank.correctOptions ?? [],
            imageKey: bank.imageKey,
            optionImageKeys: bank.optionImageKeys,
            explanation,
        };
    }
    if (bank.type === 'TRUE_FALSE') {
        return {
            type: 'TRUE_FALSE',
            content: bank.content,
            options: bank.options,
            correctFlags: bank.correctFlags ?? [],
            imageKey: bank.imageKey,
            optionImageKeys: bank.optionImageKeys,
            explanation,
        };
    }
    return {
        type: 'SINGLE_CHOICE',
        content: bank.content,
        options: bank.options,
        correctOption: bank.correctOption ?? 0,
        imageKey: bank.imageKey,
        optionImageKeys: bank.optionImageKeys,
        explanation,
    };
}
