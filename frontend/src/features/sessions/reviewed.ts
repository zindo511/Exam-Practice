import { useCallback, useState } from 'react';

/** Khóa lưu các bài giáo viên đã mở xem của một kỳ thi, trên máy này. */
function storageKey(sessionId: number): string {
    return `session-${sessionId}-reviewed`;
}

function load(sessionId: number): Set<number> {
    try {
        const raw = localStorage.getItem(storageKey(sessionId));
        const ids: unknown = raw === null ? [] : JSON.parse(raw);
        return new Set(Array.isArray(ids) ? ids.filter((id): id is number => typeof id === 'number') : []);
    } catch {
        return new Set();
    }
}

/**
 * Các bài làm giáo viên đã mở xem trong kỳ thi, để thanh chuyển học sinh đánh dấu em nào đã xem, em nào chưa. Chỉ lưu
 * trên trình duyệt này: là dấu nhắc khi duyệt bài, không phải trạng thái chấm của hệ thống (bài đã được chấm tự động).
 */
export function useReviewed(sessionId: number): { reviewed: Set<number>; markReviewed: (attemptId: number) => void } {
    const [reviewed, setReviewed] = useState(() => load(sessionId));
    const markReviewed = useCallback((attemptId: number) => {
        setReviewed((current) => {
            if (current.has(attemptId)) {
                return current;
            }
            const next = new Set(current).add(attemptId);
            try {
                localStorage.setItem(storageKey(sessionId), JSON.stringify([...next]));
            } catch {
                // Hết chỗ hoặc bị chặn lưu: vẫn đánh dấu trong lần mở trang này.
            }
            return next;
        });
    }, [sessionId]);
    return { reviewed, markReviewed };
}
