/** Việc cần làm khi học sinh bấm một phím trên màn làm bài. */
export type KeyAction = { kind: 'pick'; option: number } | { kind: 'move'; delta: -1 | 1 } | null;

const LETTERS = 'abcdef';

/**
 * Phím tắt khi làm bài: A–F chọn đáp án (chỉ những chữ có lựa chọn), ← → chuyển câu. Bỏ qua khi đang giữ
 * Ctrl, Alt hay Cmd, để không chặn phím tắt của trình duyệt (Ctrl+C, Alt+←…).
 */
export function keyAction(
    event: { key: string; ctrlKey: boolean; altKey: boolean; metaKey: boolean },
    optionCount: number,
): KeyAction {
    if (event.ctrlKey || event.altKey || event.metaKey) {
        return null;
    }
    if (event.key === 'ArrowLeft') {
        return { kind: 'move', delta: -1 };
    }
    if (event.key === 'ArrowRight') {
        return { kind: 'move', delta: 1 };
    }
    if (event.key.length === 1) {
        const option = LETTERS.indexOf(event.key.toLowerCase());
        if (option !== -1 && option < optionCount) {
            return { kind: 'pick', option };
        }
    }
    return null;
}

/**
 * Câu đánh dấu "xem lại sau" chỉ để học sinh tự nhắc mình, không gửi lên server. Lưu trong trình duyệt theo
 * bài làm, để tải lại trang không mất; không đọc hay ghi được (chế độ ẩn danh, bị chặn) thì chỉ giữ trong phiên.
 */
export function loadFlags(attemptId: number): Set<number> {
    try {
        const raw = localStorage.getItem(flagKey(attemptId));
        const ids: unknown = raw === null ? [] : JSON.parse(raw);
        return new Set(Array.isArray(ids) ? ids.filter((id): id is number => typeof id === 'number') : []);
    } catch {
        return new Set();
    }
}

export function saveFlags(attemptId: number, flags: Set<number>): void {
    try {
        localStorage.setItem(flagKey(attemptId), JSON.stringify([...flags]));
    } catch {
        // Không lưu được thì thôi; đánh dấu vẫn còn tới khi tải lại trang.
    }
}

function flagKey(attemptId: number): string {
    return `exam-practice:flags:${attemptId}`;
}
