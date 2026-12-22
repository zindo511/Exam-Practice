import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { listenEvents } from '../../shared/sse';
import { NOTIFICATIONS_KEY } from './api';

/** Phần của `document` cần để biết tab đang hiện hay bị ẩn; tách ra để test không cần trình duyệt. */
type PageVisibility = Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;

/**
 * Chạy `start` khi tab đang hiện, hủy tín hiệu của nó khi tab bị ẩn và chạy lại khi tab hiện. Trình duyệt chỉ cho
 * khoảng 6 kết nối HTTP/1.1 tới một địa chỉ, tính chung mọi tab, nên tab ẩn không được giữ stream. Trả về hàm dừng hẳn.
 */
export function runWhileVisible(page: PageVisibility, start: (signal: AbortSignal) => void): () => void {
    let running: AbortController | null = null;
    function stop() {
        running?.abort();
        running = null;
    }
    function sync() {
        if (page.visibilityState === 'hidden') {
            stop();
        } else if (running === null) {
            running = new AbortController();
            start(running.signal);
        }
    }
    sync();
    page.addEventListener('visibilitychange', sync);
    return () => {
        page.removeEventListener('visibilitychange', sync);
        stop();
    };
}

/**
 * Nghe stream thông báo (ADR-0038): có tin mới thì tải lại số chưa đọc và danh sách đang mở. Gọi một lần ở khung trang,
 * không gọi trong chuông, vì một khung có thể có hai chuông.
 */
export function useNotificationStream(): void {
    const queryClient = useQueryClient();
    useEffect(() => runWhileVisible(document, (signal) => {
        void listenEvents('/api/notifications/stream', () => {
            void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
        }, signal);
    }), [queryClient]);
}
