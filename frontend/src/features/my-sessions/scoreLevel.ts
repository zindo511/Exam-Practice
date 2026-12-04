/** Mức điểm để tô màu ô điểm: từ 80% thang điểm là tốt, từ 50% là khá, dưới 50% là cần cố gắng. */
export type ScoreLevel = 'high' | 'mid' | 'low';

export function scoreLevel(score: number, maxScore: number): ScoreLevel {
    const ratio = maxScore > 0 ? score / maxScore : 0;
    if (ratio >= 0.8) {
        return 'high';
    }
    return ratio >= 0.5 ? 'mid' : 'low';
}

/** Phần trăm thang điểm, 0–100, để vẽ thanh dưới ô điểm. */
export function scorePercent(score: number, maxScore: number): number {
    if (maxScore <= 0) {
        return 0;
    }
    return Math.min(100, Math.max(0, Math.round((score / maxScore) * 100)));
}
