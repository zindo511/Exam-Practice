import { TRUE_FALSE_STATEMENTS } from '../questions/api';
import type { AnswerValue, TrueFalseValue } from './api';

/**
 * Trạng thái một câu trên bảng số câu (ADR-0034 mục 2): chưa làm, làm dở (câu đúng sai còn ý chưa chọn), đã làm.
 * Câu làm dở vẫn tính là đã trả lời.
 */
export type AnswerState = 'empty' | 'partial' | 'done';

export function isTrueFalseValue(value: AnswerValue | undefined): value is TrueFalseValue {
    return typeof value === 'object' && !Array.isArray(value);
}

export function answerState(value: AnswerValue | undefined): AnswerState {
    if (value === undefined) {
        return 'empty';
    }
    if (typeof value === 'number') {
        return 'done';
    }
    if (typeof value === 'string') {
        return value.trim() === '' ? 'empty' : 'done';
    }
    if (Array.isArray(value)) {
        return value.length > 0 ? 'done' : 'empty';
    }
    const chosen = value.trueFalse.filter((flag) => flag !== null).length;
    return chosen === 0 ? 'empty' : chosen < TRUE_FALSE_STATEMENTS ? 'partial' : 'done';
}

/** Câu đã có đáp án chưa; text rỗng, không chọn lựa chọn hay ý nào là bỏ trống. */
export function isAnswered(value: AnswerValue | undefined): boolean {
    return answerState(value) !== 'empty';
}

/** Chọn Đúng hoặc Sai cho ý `index` của câu đúng sai; bấm lại lựa chọn đang có là bỏ chọn ý đó. */
export function chooseStatement(value: AnswerValue | undefined, index: number, flag: boolean): TrueFalseValue {
    const flags = isTrueFalseValue(value)
        ? [...value.trueFalse]
        : Array<boolean | null>(TRUE_FALSE_STATEMENTS).fill(null);
    flags[index] = flags[index] === flag ? null : flag;
    return { trueFalse: flags };
}

/** Số ý trả lời đúng của câu đúng sai; ý chưa chọn tính là sai (ADR-0034 mục 3). */
export function correctStatements(chosen: (boolean | null)[] | null | undefined, correct: boolean[]): number {
    return correct.filter((flag, index) => chosen?.[index] === flag).length;
}
