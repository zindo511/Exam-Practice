import type { ReactNode } from 'react';
import styles from './EmptyState.module.css';

type Props = {
    /** Icon của Ant Design, hiện trong ô tròn tím nhạt. */
    icon: ReactNode;
    title: string;
    /** Một câu nói bước tiếp theo nên làm. */
    description?: ReactNode;
    /** Nút hành động, ví dụ "Thêm câu hỏi". */
    actions?: ReactNode;
};

/**
 * Trang hoặc khu vực chưa có dữ liệu: nói rõ đang trống vì sao và nên làm gì tiếp, thay vì chỉ có một dòng
 * chữ xám. Kết quả tìm kiếm rỗng thì dùng câu ngắn, không cần component này.
 */
export function EmptyState({ icon, title, description, actions }: Props) {
    return (
        <div className={styles.empty}>
            <span aria-hidden="true" className={styles.icon}>{icon}</span>
            <div className={styles.title}>{title}</div>
            {description !== undefined && <div className={styles.description}>{description}</div>}
            {actions !== undefined && <div className={styles.actions}>{actions}</div>}
        </div>
    );
}
