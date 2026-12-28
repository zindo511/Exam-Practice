import { ViewTransition, type ReactNode } from 'react';
import { Outlet, useMatches } from 'react-router';
import styles from './transitions.module.css';

/**
 * Hiệu ứng chuyển trang bằng `<ViewTransition>` của React; phần chuyển động nằm ở `transitions.css`. Router đã đổi trang
 * trong `startTransition` nên chỉ cần đặt tên. Trình duyệt chưa hỗ trợ thì đổi trang ngay như thường.
 *
 * Màn làm bài và màn giám sát không dùng hiệu ứng bên trong: lúc hiệu ứng chạy, cú bấm có thể bị bỏ qua.
 */

/**
 * Thay cho `<Outlet />` trong layout: trang cũ mờ sang trang mới, menu và thanh đầu trang đứng yên. `key` theo route chứ
 * không theo đường dẫn, để đổi tham số (ví dụ sang bài học sinh kế tiếp) không dựng lại trang.
 */
export function PageOutlet() {
    const route = useMatches().at(-1)?.id;
    return (
        <ViewTransition key={route} name="page" share="page-fade" default="none">
            {/* Một phần tử bao ngoài: trang có nhiều phần tử gốc vẫn là một khối. */}
            <div><Outlet /></div>
        </ViewTransition>
    );
}

/** Tên của lớp hay kỳ thi: trượt từ thẻ trong danh sách lên tiêu đề trang. Cùng `name` là cùng một thứ ở hai trang. */
export function MovingTitle({ name, children }: { name: string; children: ReactNode }) {
    return (
        <ViewTransition name={name} share="move-title" default="none">
            <span className={styles.title}>{children}</span>
        </ViewTransition>
    );
}
