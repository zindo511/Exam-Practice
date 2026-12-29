/** `danger` là đang có đáp án hoặc bài chưa lên được server; `warn` là còn ít giờ. */
export type IslandTone = 'normal' | 'warn' | 'danger';

type Input = {
    timeUp: boolean;
    /** Hết giờ mà nộp bài bị lỗi. */
    submitFailed: boolean;
    online: boolean;
    /** Còn ít giờ, tới lúc đổi màu nhắc. */
    lowTime: boolean;
    failedCount: number;
    savingCount: number;
    /** Đã có đáp án nào chưa; chưa có thì không thể nói "Đã lưu". */
    hasAnswers: boolean;
};

/** Chữ ngắn và màu của viên trạng thái. Chỉ đổi màu khi còn ít giờ hoặc khi chưa lưu được, để không gây xao nhãng. */
export function islandStatus(input: Input): { text: string; tone: IslandTone } {
    const calm = input.lowTime ? 'warn' : 'normal';
    if (input.timeUp) {
        return input.submitFailed ? { text: 'Chưa nộp được', tone: 'danger' } : { text: 'Đang chốt bài', tone: calm };
    }
    if (!input.online) {
        return { text: 'Mất mạng', tone: 'danger' };
    }
    if (input.failedCount > 0) {
        return { text: `Chưa lưu ${input.failedCount} câu`, tone: 'danger' };
    }
    if (input.savingCount > 0) {
        return { text: `Đang lưu ${input.savingCount} câu`, tone: calm };
    }
    return { text: input.hasAnswers ? 'Đã lưu' : 'Tự động lưu', tone: calm };
}
