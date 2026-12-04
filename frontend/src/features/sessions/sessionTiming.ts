const TIME = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' });

/** "45 phút", "1 giờ", "1 giờ 30 phút", "2 ngày 3 giờ". */
export function formatSpan(minutes: number): string {
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    const rest = minutes % 60;
    const parts = [
        days > 0 ? `${days} ngày` : '',
        hours > 0 ? `${hours} giờ` : '',
        rest > 0 ? `${rest} phút` : '',
    ].filter((part) => part !== '');
    return parts.length === 0 ? '0 phút' : parts.join(' ');
}

export type TimingNote = { text: string; warning: boolean };

/**
 * Câu tóm tắt thời gian dưới giờ mở / giờ đóng. Bài làm hết hạn ở thời điểm sớm hơn giữa lúc bắt đầu + thời
 * lượng đề và giờ đóng kỳ thi, nên học sinh bắt đầu muộn sẽ có ít thời gian hơn.
 *
 * @returns `null` khi thiếu giờ hoặc giờ đóng không sau giờ mở (ô giờ đóng đã báo lỗi riêng)
 */
export function timingNote(startAt: Date | null, endAt: Date | null, durationMinutes: number | null): TimingNote | null {
    if (startAt === null || endAt === null || endAt <= startAt) {
        return null;
    }
    const windowMinutes = Math.round((endAt.getTime() - startAt.getTime()) / 60_000);
    const open = `Kỳ thi mở ${formatSpan(windowMinutes)}.`;
    if (durationMinutes === null) {
        return { text: open, warning: false };
    }
    if (windowMinutes < durationMinutes) {
        return {
            text: `${open} Ngắn hơn thời lượng đề (${durationMinutes} phút): bài sẽ tự nộp khi kỳ thi đóng.`,
            warning: true,
        };
    }
    const latestStart = new Date(endAt.getTime() - durationMinutes * 60_000);
    return {
        text: `${open} Học sinh cần bắt đầu trước ${TIME.format(latestStart)} để có đủ ${durationMinutes} phút.`,
        warning: false,
    };
}
