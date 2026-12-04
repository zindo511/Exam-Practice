import type { ReactNode } from 'react';
import { InboxOutlined } from '@ant-design/icons';
import styles from './EmptyState.module.css';

type Props = {
    /** Icon của Ant Design, hiện trong ô tròn tím nhạt. Mặc định là hộp trống. */
    icon?: ReactNode;
    title: ReactNode;
    /** Một câu nói bước tiếp theo nên làm. */
    description?: ReactNode;
    /** Nút hành động, ví dụ "Thêm câu hỏi". */
    actions?: ReactNode;
    /**
     * Bản gọn cho chỗ hẹp hoặc kết quả lọc, tìm kiếm rỗng (ví dụ "Không có câu nào khớp …"), khi người dùng đã
     * biết vì sao trống.
     */
    compact?: boolean;
};

/**
 * Trang hoặc khu vực không có dữ liệu: nói rõ đang trống vì sao và nên làm gì tiếp, thay vì chỉ có một dòng chữ
 * xám. Mọi chỗ trống trong ứng dụng đều dùng component này (không dùng `Empty` của Ant Design) cho đồng bộ.
 */
export function EmptyState({ icon = <InboxOutlined />, title, description, actions, compact = false }: Props) {
    return (
        <div className={compact ? styles.compact : styles.empty}>
            <span aria-hidden="true" className={styles.icon}>{icon}</span>
            <div className={styles.title}>{title}</div>
            {description !== undefined && <div className={styles.description}>{description}</div>}
            {actions !== undefined && <div className={styles.actions}>{actions}</div>}
        </div>
    );
}
