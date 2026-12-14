import { useCallback, useEffect, useState } from 'react';

/**
 * Đếm ngược theo giây cho nút "Gửi lại mã" (khớp thời gian chờ gửi lại 60 giây của máy chủ).
 * `start()` bắt đầu lại từ `seconds`; `remaining = 0` là được bấm.
 */
export function useCountdown(seconds: number): { remaining: number; start: () => void } {
    const [deadline, setDeadline] = useState<number | null>(null);
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        if (deadline === null) {
            return;
        }
        const timer = window.setInterval(() => {
            const current = Date.now();
            setNow(current);
            if (current >= deadline) {
                window.clearInterval(timer);
            }
        }, 1000);
        return () => window.clearInterval(timer);
    }, [deadline]);

    const start = useCallback(() => {
        const current = Date.now();
        setNow(current);
        setDeadline(current + seconds * 1000);
    }, [seconds]);

    const remaining = deadline === null ? 0 : Math.max(0, Math.ceil((deadline - now) / 1000));
    return { remaining, start };
}
