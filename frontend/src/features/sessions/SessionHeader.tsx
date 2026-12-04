import type { ReactNode } from 'react';
import { Tag, Typography } from 'antd';
import { Link } from 'react-router';
import type { SessionStatus } from './api';
import styles from './Sessions.module.css';
import { SessionStatusTag } from './SessionStatusTag';
import { SessionTabs, type SessionTab } from './SessionTabs';

type Props = {
    sessionId: number;
    title: string;
    status: SessionStatus;
    current: SessionTab;
    /** `false` thì hiện nhãn "Không giám sát". */
    proctored: boolean;
    /** Nút thao tác bên phải tiêu đề; trang không có nút thì bỏ trống. */
    actions?: ReactNode;
};

/**
 * Phần đầu chung của trang Tổng quan, Đề thi và Giám sát: link quay lại, tiêu đề, trạng thái, nút thao tác, tab.
 * Dùng chung để chuyển tab không làm tiêu đề và thanh tab nhảy vị trí. Hàng tiêu đề luôn cao ít nhất
 * bằng một nút, nên có nút hay không thì thanh tab vẫn ở cùng chỗ.
 */
export function SessionHeader({ sessionId, title, status, current, proctored, actions }: Props) {
    return (
        <header className={styles.sessionHeader}>
            <Link to="/teacher/sessions">Tất cả kỳ thi</Link>
            <div className={styles.titleRow}>
                <div className={styles.titleGroup}>
                    <Typography.Title level={1} className={styles.heading}>{title}</Typography.Title>
                    <SessionStatusTag status={status} />
                    {!proctored && <Tag variant="filled">Không giám sát</Tag>}
                </div>
                {actions !== undefined && <div className={styles.titleActions}>{actions}</div>}
            </div>
            {status !== 'CANCELLED' && <SessionTabs sessionId={sessionId} current={current} />}
        </header>
    );
}
