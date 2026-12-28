import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();
let timer: number | undefined;

/** Mọi chữ đếm giờ trên trang dùng chung một nhịp, nên cùng nhảy số và chỉ vẽ một lần mỗi giây. */
function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    timer ??= window.setInterval(() => listeners.forEach((notify) => notify()), 1000);
    return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
            window.clearInterval(timer);
            timer = undefined;
        }
    };
}

/**
 * Chữ đổi theo thời gian, ví dụ đồng hồ đếm ngược. Mỗi giây chỉ chữ này vẽ lại, và chỉ khi nó thật sự đổi; trang chứa
 * nó không phải giữ `now` rồi vẽ lại toàn bộ.
 */
export function Ticking({ read }: { read: (now: number) => string }) {
    return useSyncExternalStore(subscribe, () => read(Date.now()));
}
