import { useState } from 'react';

/**
 * Số trang (từ 0) của một danh sách có bộ lọc; bộ lọc đổi thì về trang đầu. Đặt lại ngay trong lúc render chứ không
 * trong `useEffect`: chờ tới effect thì danh sách đã kịp gọi API với trang cũ của bộ lọc mới.
 */
export function usePage(...filters: (string | number | boolean | null)[]): [number, (page: number) => void] {
    const key = JSON.stringify(filters);
    const [state, setState] = useState({ key, page: 0 });
    const changed = state.key !== key;
    if (changed) {
        setState({ key, page: 0 });
    }
    return [changed ? 0 : state.page, (page) => setState({ key, page })];
}
