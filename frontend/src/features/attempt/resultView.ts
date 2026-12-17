import { hasNoChoice } from '../questions/optionKeys';
import type { AttemptQuestion } from './api';

/**
 * Kết quả một câu khi đã được xem đáp án: đúng, đúng một phần (câu đúng sai có điểm nhưng chưa đúng cả 4 ý,
 * ADR-0034), sai, bỏ trống, hoặc câu đã hủy (ADR-0027).
 */
export type Verdict = 'correct' | 'partial' | 'wrong' | 'blank' | 'voided';

export function verdictOf(question: AttemptQuestion): Verdict {
    if (question.voided) {
        return 'voided';
    }
    if (question.correct === true) {
        return 'correct';
    }
    if (question.type === 'TRUE_FALSE') {
        if (!(question.trueFalse?.some((flag) => flag !== null) ?? false)) {
            return 'blank';
        }
        return (question.earnedPoints ?? 0) > 0 ? 'partial' : 'wrong';
    }
    return hasNoChoice(question) && question.textAnswer === null ? 'blank' : 'wrong';
}

export const VERDICT_LABEL: Record<Verdict, string> = {
    correct: 'Đúng',
    partial: 'Đúng một phần',
    wrong: 'Sai',
    blank: 'Bỏ trống',
    voided: 'Câu đã hủy, tính đúng',
};

/** Số câu theo từng kết quả, cho dòng tóm tắt dưới điểm. */
export function countVerdicts(questions: AttemptQuestion[]): Record<Verdict, number> {
    const counts: Record<Verdict, number> = { correct: 0, partial: 0, wrong: 0, blank: 0, voided: 0 };
    for (const question of questions) {
        counts[verdictOf(question)] += 1;
    }
    return counts;
}

/** Câu cần xem lại: sai, đúng một phần hoặc bỏ trống. */
export function needsReview(question: AttemptQuestion): boolean {
    const verdict = verdictOf(question);
    return verdict === 'wrong' || verdict === 'partial' || verdict === 'blank';
}
