import { hasNoChoice } from '../questions/optionKeys';
import type { AttemptItem } from './api';

/** Kết quả một câu, quyết định màu ô trong bảng câu, vạch màu bên trái câu và nhãn. */
export type Verdict = 'right' | 'partial' | 'wrong' | 'blank' | 'pending' | 'voided';

export const VERDICT_LABEL: Record<Verdict, string> = {
    right: 'Đúng',
    partial: 'Đúng một phần',
    wrong: 'Sai',
    blank: 'Bỏ trống',
    pending: 'Chưa trả lời',
    voided: 'Câu đã hủy, tính đúng',
};

export function isUnanswered(item: AttemptItem): boolean {
    return hasNoChoice(item) && item.textAnswer === null && item.trueFalse === null;
}

/**
 * Bài đang làm thì câu chưa chọn là "Chưa trả lời" (chưa tính sai); bài đã kết thúc mới là "Bỏ trống". Câu đã hủy
 * tính đúng cho mọi bài (ADR-0027). Câu đúng sai có điểm mà chưa đúng cả 4 ý là "Đúng một phần" (ADR-0034).
 */
export function verdictOf(item: AttemptItem, inProgress: boolean): Verdict {
    if (item.voided) {
        return 'voided';
    }
    if (isUnanswered(item)) {
        return inProgress ? 'pending' : 'blank';
    }
    if (item.correct) {
        return 'right';
    }
    return item.type === 'TRUE_FALSE' && item.earnedPoints > 0 ? 'partial' : 'wrong';
}

/** Câu giáo viên cần xem kỹ: sai, đúng một phần, bỏ trống. */
export function needsReview(verdict: Verdict): boolean {
    return verdict === 'wrong' || verdict === 'partial' || verdict === 'blank';
}

/** Số câu theo kết quả; câu hủy tính vào đúng, đúng một phần tính vào sai. */
export type VerdictCounts = { right: number; wrong: number; blank: number };

export function countVerdicts(items: AttemptItem[], inProgress: boolean): VerdictCounts {
    const counts: VerdictCounts = { right: 0, wrong: 0, blank: 0 };
    for (const item of items) {
        const verdict = verdictOf(item, inProgress);
        if (verdict === 'right' || verdict === 'voided') {
            counts.right += 1;
        } else if (verdict === 'blank' || verdict === 'pending') {
            counts.blank += 1;
        } else {
            counts.wrong += 1;
        }
    }
    return counts;
}

/** Điểm của học sinh trong một chuyên đề (ADR-0035). */
export type TopicScore = {
    /** `null` là các câu chưa phân loại. */
    topicName: string | null;
    questionCount: number;
    rightCount: number;
    earnedPoints: number;
    maxPoints: number;
};

/**
 * Gom điểm theo chuyên đề, theo thứ tự chuyên đề xuất hiện đầu tiên trong đề; câu chưa phân loại gom vào một nhóm
 * cuối. Câu hủy tính đúng như khi chấm.
 */
export function scoreByTopic(items: AttemptItem[], inProgress: boolean): TopicScore[] {
    const groups = new Map<string | null, TopicScore>();
    for (const item of items) {
        const key = item.topicName;
        const group = groups.get(key) ?? { topicName: key, questionCount: 0, rightCount: 0, earnedPoints: 0, maxPoints: 0 };
        const verdict = verdictOf(item, inProgress);
        group.questionCount += 1;
        group.rightCount += verdict === 'right' || verdict === 'voided' ? 1 : 0;
        group.earnedPoints += item.earnedPoints;
        group.maxPoints += item.maxPoints;
        groups.set(key, group);
    }
    const all = [...groups.values()];
    return [...all.filter((g) => g.topicName !== null), ...all.filter((g) => g.topicName === null)];
}

/** Thời gian làm bài, làm tròn xuống phút: "42 phút", "1 giờ 5 phút"; dưới 1 phút là "dưới 1 phút". */
export function formatDuration(startedAt: string, endedAt: string): string {
    const minutes = Math.floor((new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 60_000);
    if (minutes < 1) {
        return 'dưới 1 phút';
    }
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (hours === 0) {
        return `${rest} phút`;
    }
    return rest === 0 ? `${hours} giờ` : `${hours} giờ ${rest} phút`;
}
