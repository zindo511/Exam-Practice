import type { ReactNode } from 'react';
import { Button } from 'antd';
import {
    CloseCircleOutlined,
    CompassOutlined,
    ExclamationCircleOutlined,
    InfoCircleOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router';
import { CenteredPage } from './CenteredPage';
import styles from './StatusView.module.css';

export type StatusKind = '404' | 'info' | 'warning' | 'error';

export type StatusViewProps = {
    /** Sắc thái trạng thái: 404 / info (tím chàm), warning (cam), error (đỏ). */
    status?: StatusKind;
    /** Icon tùy chọn thay thế icon mặc định theo `status`. */
    icon?: ReactNode;
    title: ReactNode;
    subTitle?: ReactNode;
    /** Nhãn nút hành động chính (dùng kèm `to` hoặc `onAction`). */
    actionLabel?: string;
    /** Đường dẫn điều hướng SPA khi bấm `actionLabel` (dùng `useNavigate`, không reload trang). */
    to?: string;
    /** Xử lý khi bấm `actionLabel`. */
    onAction?: () => void;
    /** Nhóm nút tùy chỉnh (thay thế nút `actionLabel` mặc định khi cần nhiều hơn 1 thao tác). */
    extra?: ReactNode;
    /** Bọc `CenteredPage` toàn màn hình (mặc định `true`). */
    centered?: boolean;
};

const DEFAULT_ICON: Record<StatusKind, ReactNode> = {
    '404': <CompassOutlined />,
    info: <InfoCircleOutlined />,
    warning: <ExclamationCircleOutlined />,
    error: <CloseCircleOutlined />,
};

const ICON_CLASS: Record<StatusKind, string | undefined> = {
    '404': styles.icon_404,
    info: styles.icon_info,
    warning: styles.icon_warning,
    error: styles.icon_error,
};

/**
 * Trang trạng thái tối giản thay cho `Result` của Ant Design: hộp icon bo góc đồng bộ `EmptyState`, tiêu đề `h1`
 * đúng ngữ nghĩa, phụ đề và thao tác điều hướng SPA.
 */
export function StatusView({
    status = 'info',
    icon,
    title,
    subTitle,
    actionLabel,
    to,
    onAction,
    extra,
    centered = true,
}: StatusViewProps) {
    const navigate = useNavigate();

    const handleAction = () => {
        onAction?.();
        if (to !== undefined) {
            void navigate(to);
        }
    };

    const actions = extra ?? (actionLabel !== undefined ? (
        <Button type="primary" size="large" onClick={handleAction}>
            {actionLabel}
        </Button>
    ) : null);

    const cardBody = (
        <>
            <span aria-hidden="true" className={`${styles.icon ?? ''} ${ICON_CLASS[status] ?? ''}`}>
                {icon ?? DEFAULT_ICON[status]}
            </span>
            <h1 className={styles.title}>{title}</h1>
            {subTitle !== undefined && <p className={styles.subTitle}>{subTitle}</p>}
            {actions !== null && <div className={styles.actions}>{actions}</div>}
        </>
    );

    if (centered) {
        return (
            <CenteredPage>
                <main className={styles.card}>{cardBody}</main>
            </CenteredPage>
        );
    }

    return (
        <div className={styles.inline}>
            <section className={styles.card} aria-label={typeof title === 'string' ? title : undefined}>
                {cardBody}
            </section>
        </div>
    );
}
