import { useEffect } from 'react';

const APP_NAME = 'Exam Practice';

/** Tên trang trên tab trình duyệt, ví dụ "Thi thử – Giám sát · Exam Practice"; rỗng thì chỉ tên ứng dụng. */
export function pageTitle(title: string | null | undefined): string {
    const trimmed = title?.trim() ?? '';
    return trimmed === '' ? APP_NAME : `${trimmed} · ${APP_NAME}`;
}

/** Đặt tên tab theo trang đang xem; giáo viên mở nhiều tab thì phân biệt được. Rời trang thì trả lại tên chung. */
export function useDocumentTitle(title: string | null | undefined): void {
    useEffect(() => {
        document.title = pageTitle(title);
        return () => {
            document.title = APP_NAME;
        };
    }, [title]);
}
