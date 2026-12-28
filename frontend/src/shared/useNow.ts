import { useEffect, useState } from 'react';

/** Giờ hiện tại, 10 giây một nhịp: dữ liệu tải lại mà không đổi thì trang không tự vẽ lại thời gian còn lại. */
export function useNow(): Date {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 10_000);
        return () => window.clearInterval(timer);
    }, []);
    return now;
}
