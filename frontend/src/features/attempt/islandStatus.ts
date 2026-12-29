/** `danger` là đang có đáp án hoặc bài chưa lên được server. Còn ít giờ được báo riêng ở phần đồng hồ. */
export type IslandTone = 'normal' | 'danger';

type Input = {
    timeUp: boolean;
    /** Hết giờ mà nộp bài bị lỗi. */
    submitFailed: boolean;
    online: boolean;
    failedCount: number;
    savingCount: number;
    /** Đã có đáp án nào chưa; chưa có thì không thể nói "Đã lưu". */
    hasAnswers: boolean;
};

/** Chữ ngắn và màu của phần trạng thái lưu. Chỉ đổi màu khi chưa lưu, chưa nộp được, để không gây xao nhãng. */
export function islandStatus(input: Input): { text: string; tone: IslandTone } {
    if (input.timeUp) {
        return input.submitFailed ? { text: 'Chưa nộp được', tone: 'danger' } : { text: 'Đang chốt bài', tone: 'normal' };
    }
    if (!input.online) {
        return { text: 'Mất mạng', tone: 'danger' };
    }
    if (input.failedCount > 0) {
        return { text: `Chưa lưu ${input.failedCount} câu`, tone: 'danger' };
    }
    if (input.savingCount > 0) {
        return { text: `Đang lưu ${input.savingCount} câu`, tone: 'normal' };
    }
    return { text: input.hasAnswers ? 'Đã lưu' : 'Tự động lưu', tone: 'normal' };
}
