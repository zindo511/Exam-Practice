import { useState, type ReactNode } from 'react';
import { Badge, Button, Drawer, Popover, Skeleton } from 'antd';
import {
    BellOutlined,
    CalendarOutlined,
    CloseOutlined,
    FileDoneOutlined,
    StopOutlined,
    TeamOutlined,
    TrophyOutlined,
    UserAddOutlined,
} from '@ant-design/icons';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';
import { EmptyState } from '../../shared/EmptyState';
import { SIDER_WIDTH } from '../../shared/layouts/siderWidth';
import { QueryError } from '../../shared/QueryError';
import { useAuth } from '../auth/AuthContext';
import {
    getUnreadCount,
    listNotifications,
    markAllNotificationsRead,
    markNotificationRead,
    NOTIFICATIONS_KEY,
    type AppNotification,
    type NotificationType,
} from './api';
import { describeNotification, formatAgo, groupByDay } from './describe';
import { EmailPreference } from './EmailPreference';
import styles from './NotificationBell.module.css';

/**
 * Chuông thông báo (ADR-0038). Số chưa đọc tải khi mở trang, khi quay lại tab và khi `useNotificationStream` báo có
 * tin mới; danh sách tải mỗi lần mở chuông. Bấm một thông báo thì đánh dấu đã đọc rồi mở trang liên quan.
 *
 * `icon` là nút tròn cho thanh đầu trang; `row` là một dòng có chữ cho thanh bên, mở bảng cao hết màn hình
 * sát thanh bên.
 */
export function NotificationBell({ variant = 'icon' }: { variant?: 'icon' | 'row' }) {
    // Nhớ trang lúc mở: sang trang khác (menu vẫn bấm được khi bảng đang mở) thì bảng tự đóng.
    const { pathname } = useLocation();
    const [openedAt, setOpenedAt] = useState<string | null>(null);
    const open = openedAt === pathname;
    const setOpen = (next: boolean) => setOpenedAt(next ? pathname : null);
    const unread = useQuery({ queryKey: [...NOTIFICATIONS_KEY, 'unread'], queryFn: getUnreadCount });
    const count = unread.data?.count ?? 0;
    const label = count > 0 ? `Thông báo, ${count} chưa đọc` : 'Thông báo';

    if (variant === 'row') {
        return (
            <>
                <button
                    type="button"
                    className={open ? styles.rowOpen : styles.row}
                    aria-label={label}
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                >
                    <BellOutlined aria-hidden="true" />
                    <span className={styles.rowLabel}>Thông báo</span>
                    <Badge count={count} overflowCount={99} />
                </button>
                <Drawer
                    placement="left"
                    size={440}
                    // Mở từ mép phải thanh bên, để menu và dòng Thông báo vẫn thấy và bấm được.
                    rootStyle={{ insetInlineStart: SIDER_WIDTH }}
                    rootClassName={styles.drawer}
                    // Không làm tối trang vì chỉ liếc qua thông báo; lớp phủ trong suốt vẫn nhận cú bấm ra ngoài để đóng.
                    styles={{ mask: { background: 'transparent' } }}
                    closable={false}
                    open={open}
                    onClose={() => setOpen(false)}
                    destroyOnHidden
                    aria-label="Thông báo"
                >
                    <NotificationPanel tall unreadCount={count} onClose={() => setOpen(false)} />
                </Drawer>
            </>
        );
    }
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
                aria-label={label}
                icon={<Badge count={count} size="small" overflowCount={99}><BellOutlined className={styles.icon} /></Badge>}
            />
        </Popover>
    );
}

/** `tall` là bản chiếm hết chiều cao của bảng bên, có nút đóng; mặc định là khung nhỏ dưới chuông. */
function NotificationPanel({ unreadCount, onClose, tall = false }: {
    unreadCount: number;
    onClose: () => void;
    tall?: boolean;
}) {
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
        <section className={tall ? styles.panelTall : styles.panel} aria-label="Thông báo">
            <header className={styles.header}>
                <h2 className={styles.title}>Thông báo</h2>
                {items.length > 0 && (
                    <Button
                        type="link"
                        size="small"
                        disabled={unreadCount === 0}
                        loading={readAll.isPending}
                        onClick={() => readAll.mutate()}
                    >
                        Đánh dấu đã đọc tất cả
                    </Button>
                )}
                {tall && <Button type="text" aria-label="Đóng" icon={<CloseOutlined />} onClick={onClose} />}
            </header>
            {list.isPending && <Skeleton active title={false} paragraph={{ rows: 4 }} />}
            {list.isError && <QueryError error={list.error} onRetry={() => list.refetch()} />}
            {list.isSuccess && items.length === 0 && (
                <EmptyState
                    compact
                    icon={<BellOutlined />}
                    title="Chưa có thông báo nào"
                    description={user?.role === 'TEACHER'
                        ? 'Bạn sẽ được báo khi có bài mới kết thúc hoặc có học sinh xin vào lớp.'
                        : 'Bạn sẽ được báo khi được giao kỳ thi, kỳ thi bị hủy hoặc có kết quả.'}
                />
            )}
            {items.length > 0 && (
                <div className={styles.list}>
                    {groupByDay(items).map((group) => (
                        <section key={group.label} aria-label={group.label}>
                            <h3 className={styles.day}>{group.label}</h3>
                            <ul className={styles.rows}>
                                {group.items.map((notification) => (
                                    <li key={notification.id}>
                                        <NotificationRow notification={notification} onOpen={openNotification} />
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>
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

/** Icon và màu theo loại, để lướt qua danh sách dài là nhận ra từng việc. */
const LOOK: Record<NotificationType, { icon: ReactNode; tone: string | undefined }> = {
    EXAM_ASSIGNED: { icon: <CalendarOutlined />, tone: styles.tonePrimary },
    EXAM_CANCELLED: { icon: <StopOutlined />, tone: styles.toneDanger },
    RESULTS_PUBLISHED: { icon: <TrophyOutlined />, tone: styles.toneWarning },
    CLASS_APPROVED: { icon: <TeamOutlined />, tone: styles.toneSuccess },
    ATTEMPT_FINISHED: { icon: <FileDoneOutlined />, tone: styles.toneSuccess },
    CLASS_JOIN_REQUESTED: { icon: <UserAddOutlined />, tone: styles.toneWarning },
};

function NotificationRow({ notification, onOpen }: {
    notification: AppNotification;
    onOpen: (notification: AppNotification) => void;
}) {
    const view = describeNotification(notification);
    const look = LOOK[notification.type];
    return (
        <button
            type="button"
            className={notification.read ? styles.item : styles.itemUnread}
            onClick={() => onOpen(notification)}
        >
            <span aria-hidden="true" className={look.tone}>{look.icon}</span>
            <span className={styles.body}>
                <span className={styles.heading}>{view.heading}</span>
                <span className={styles.subject}>{notification.title}</span>
                {view.detail !== undefined && <span className={styles.meta}>{view.detail}</span>}
            </span>
            <span className={styles.side}>
                <span className={styles.meta}>{formatAgo(notification.createdAt)}</span>
                {!notification.read && <span className={styles.dot} role="img" aria-label="Chưa đọc" />}
            </span>
        </button>
    );
}
