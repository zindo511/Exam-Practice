import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';

/** Tham số trên URL để trang mở sẵn hộp thoại tạo mới, ví dụ `/teacher/questions?tao=1`. */
export const CREATE_PARAM = 'tao';

/**
 * Link `?tao=1` (từ màn bắt đầu của giáo viên mới) mở sẵn hộp thoại tạo mới của trang. Đọc xong thì bỏ tham số
 * khỏi URL, để tải lại trang hay bấm Back không mở lại hộp thoại.
 *
 * @param ready dữ liệu cần để chọn hộp thoại đã tải xong chưa; chưa xong thì chờ
 * @param open  mở hộp thoại tạo mới
 */
export function useCreateFromUrl(ready: boolean, open: () => void): void {
    const [params, setParams] = useSearchParams();
    const requested = params.get(CREATE_PARAM) === '1';
    const openRef = useRef(open);
    openRef.current = open;

    useEffect(() => {
        if (!requested || !ready) {
            return;
        }
        openRef.current();
        setParams((current) => {
            const next = new URLSearchParams(current);
            next.delete(CREATE_PARAM);
            return next;
        }, { replace: true });
    }, [requested, ready, setParams]);
}
