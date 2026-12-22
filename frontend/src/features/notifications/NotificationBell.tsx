import { useState } from 'react';
import { Badge, Button, Popover, Skeleton } from 'antd';
import { BellOutlined } from '@ant-design/icons';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { EmptyState } from '../../shared/EmptyState';
import { QueryError } from '../../shared/QueryError';
import { useAuth } from '../auth/AuthContext';
import {
    getUnreadCount,
    listNotifications,
    markAllNotificationsRead,
    markNotificationRead,
    NOTIFICATIONS_KEY,
    type AppNotification,
} from './api';
import { describeNotification, formatAgo } from './describe';
import { EmailPreference } from './EmailPreference';
import styles from './NotificationBell.module.css';

/**
 * Chuông thông báo (ADR-0038). Số chưa đọc tải khi mở trang, khi quay lại tab và khi `useNotificationStream` báo có
 * tin mới; danh sách tải mỗi lần mở chuông. Bấm một thông báo thì đánh dấu đã đọc rồi mở trang liên quan.
 */
export function NotificationBell() {
    const [open, setOpen] = useState(false);
    const unread = useQuery({ queryKey: [...NOTIFICATIONS_KEY, 'unread'], queryFn: getUnreadCount });
    const count = unread.data?.count ?? 0;

    return (
        <Popover
            trigger="click"
            // Canh giữa thì Ant Design tự đẩy khung vào trong màn hẹp; bottomRight sẽ bị cắt mép trái trên điện thoại.
            placement="bottom"
            open={open}
            onOpenChange={setOpen}
            destroyOnHidden
            content={<NotificationPanel unreadCount={count} onClose={() => setOpen(false)} />}
        >
            <Button
                type="text"
                shape="circle"
                aria-label={count > 0 ? `Thông báo, ${count} chưa đọc` : 'Thông báo'}
                icon={<Badge count={count} size="small" overflowCount={99}><BellOutlined className={styles.icon} /></Badge>}
            />
        </Popover>
    );
}

function NotificationPanel({ unreadCount, onClose }: { unreadCount: number; onClose: () => void }) {
    const navigate = useNavigate();
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const list = useInfiniteQuery({
        queryKey: [...NOTIFICATIONS_KEY, 'list'],
        queryFn: ({ pageParam }) => listNotifications(pageParam),
        initialPageParam: 0,
        getNextPageParam: (last) => (last.page + 1 < last.totalPages ? last.page + 1 : undefined),
    });
    const refresh = () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
    const readOne = useMutation({ mutationFn: markNotificationRead, onSettled: refresh });
    const readAll = useMutation({ mutationFn: markAllNotificationsRead, onSettled: refresh });
    // Có thông báo mới chen vào giữa hai lần tải thì trang sau lặp lại dòng cuối của trang trước.
    const items = [...new Map((list.data?.pages ?? []).flatMap((page) => page.content).map((n) => [n.id, n])).values()];

    function openNotification(notification: AppNotification) {
        if (!notification.read) {
            readOne.mutate(notification.id);
        }
        onClose();
        navigate(describeNotification(notification).to);
    }

    return (
        <section className={styles.panel} aria-label="Thông báo">
            <header className={styles.header}>
                <h2 className={styles.title}>Thông báo</h2>
                <Button
                    type="link"
                    size="small"
                    disabled={unreadCount === 0}
                    loading={readAll.isPending}
                    onClick={() => readAll.mutate()}
                >
                    Đánh dấu đã đọc tất cả
                </Button>
            </header>
            {list.isPending && <Skeleton active title={false} paragraph={{ rows: 4 }} />}
            {list.isError && <QueryError error={list.error} onRetry={() => list.refetch()} />}
            {list.isSuccess && items.length === 0 && (
                <EmptyState compact icon={<BellOutlined />} title="Chưa có thông báo nào" />
            )}
            {items.length > 0 && (
                <ul className={styles.list}>
                    {items.map((notification) => {
                        const view = describeNotification(notification);
                        return (
                            <li key={notification.id}>
                                <button
                                    type="button"
                                    className={notification.read ? styles.item : styles.itemUnread}
                                    onClick={() => openNotification(notification)}
                                >
                                    <span className={styles.heading}>
                                        {view.heading}
                                        {!notification.read && <span className={styles.dot} role="img" aria-label="Chưa đọc" />}
                                    </span>
                                    <span className={styles.subject}>{notification.title}</span>
                                    {view.detail !== undefined && <span className={styles.meta}>{view.detail}</span>}
                                    <span className={styles.meta}>{formatAgo(notification.createdAt)}</span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
            {list.hasNextPage && (
                <Button type="text" block loading={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>
                    Xem thêm
                </Button>
            )}
            {/* Chỉ học sinh có thông báo gửi qua email (ADR-0038). */}
            {user?.role === 'STUDENT' && <EmailPreference linkedEmail={user.email} />}
        </section>
    );
}
