import { formatScore } from './format';

/** Số khoảng điểm của biểu đồ phân bố, khớp backend (`SessionStatisticsResponse.BUCKET_COUNT`). */
export const BUCKET_COUNT = 10;

/** Nhãn các khoảng điểm trên thang của kỳ thi: thang 10 là "0–1", …, "9–10"; thang 15 là "0–1,5", …. */
export function bucketLabels(maxScore: number): string[] {
    return Array.from({ length: BUCKET_COUNT }, (_, i) => {
        const from = (maxScore * i) / BUCKET_COUNT;
        const to = (maxScore * (i + 1)) / BUCKET_COUNT;
        return `${formatScore(from)}–${formatScore(to)}`;
    });
}

/** Phần trăm làm đúng, làm tròn tới số nguyên; `null` khi chưa ai có điểm. */
export function correctPercent(correctCount: number, gradedCount: number): number | null {
    return gradedCount === 0 ? null : Math.round((correctCount * 100) / gradedCount);
}

/** Chiều cao cột theo phần trăm cột cao nhất; cột 0 học sinh cao 0. */
export function barHeights(counts: number[]): number[] {
    const max = Math.max(0, ...counts);
    return counts.map((count) => (max === 0 ? 0 : (count * 100) / max));
}
