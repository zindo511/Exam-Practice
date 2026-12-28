import type { ReactNode } from 'react';
import { App, Button, Flex, Skeleton } from 'antd';
import { CalendarOutlined, CheckOutlined, UserAddOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { DateLeaf } from '../../shared/DateLeaf';
import { EmptyState } from '../../shared/EmptyState';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { PanelsSkeleton } from '../../shared/Skeletons';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { useNow } from '../../shared/useNow';
import { OverviewPanel, OverviewRow, Today } from '../overview/OverviewPanel';
import overview from '../overview/TeacherOverviewPage.module.css';
import { opensIn, timeLeft } from '../sessions/countdown';
import { formatDateTime, formatRelativeRange } from '../sessions/format';
import {
    changeUserStatus, getExamDesignStats, getSessionStats, getUserStats, listAllSessions, listUsers,
    type AdminSession, type AdminUser,
} from './api';
import styles from './Admin.module.css';
import { ROLE_LABEL } from './format';
import { UserRowActions } from './UserRowActions';

/** Kỳ thi tự mở, tự đóng và tài khoản mới đăng ký bất cứ lúc nào, nên tải lại định kỳ. */
const POLL_MS = 30_000;

/** Số dòng mỗi khung; muốn xem hết thì sang danh sách. */
const SHORT_LIST = 5;

/** Trang đầu của quản trị viên: tài khoản chờ duyệt trước, rồi kỳ thi đang và sắp diễn ra, cuối cùng là số liệu. */
export function AdminOverviewPage() {
    useDocumentTitle('Tổng quan');
    const now = useNow();
    const pending = useQuery({
        queryKey: ['admin', 'users', 'overview'],
        // Chờ lâu nhất lên đầu.
        queryFn: () => listUsers(0, { role: null, status: 'PENDING', keyword: '', sort: 'createdAt,asc' }),
        refetchInterval: POLL_MS,
    });
    const open = useSessions('OPEN', 'endAt,asc');
    const scheduled = useSessions('SCHEDULED', 'startAt,asc');
    const users = useQuery({ queryKey: ['admin', 'stats', 'users'], queryFn: getUserStats });
    const exams = useQuery({ queryKey: ['admin', 'stats', 'exams'], queryFn: getExamDesignStats });
    const sessions = useQuery({ queryKey: ['admin', 'stats', 'sessions'], queryFn: getSessionStats, refetchInterval: POLL_MS });

    const lists = [pending, open, scheduled];
    const failed = lists.filter((query) => query.isError);
    const summary = [
        (pending.data?.totalElements ?? 0) > 0 ? `${pending.data!.totalElements} tài khoản chờ duyệt` : '',
        (open.data?.totalElements ?? 0) > 0 ? `${open.data!.totalElements} kỳ thi đang mở` : '',
    ].filter((part) => part !== '').join(', ');

    return (
        <Flex vertical gap={24}>
            <PageHeader
                title="Tổng quan"
                subtitle={(
                    <>
                        <Today now={now} />
                        {summary !== '' && <> · <strong className={overview.summary}>{summary}</strong></>}
                    </>
                )}
            />

            {failed.length > 0 && (
                <QueryError error={failed[0]!.error!} onRetry={() => failed.forEach((query) => void query.refetch())} />
            )}

            {lists.some((query) => query.isPending) ? <PanelsSkeleton /> : (
                <>
                    {pending.data !== undefined && pending.data.content.length > 0 && (
                        <PendingUsers users={pending.data.content.slice(0, SHORT_LIST)} total={pending.data.totalElements} />
                    )}

                    <div className={overview.columns}>
                        {open.data !== undefined && (
                            <OverviewPanel
                                title="Đang thi"
                                all={{ to: '/admin/sessions?status=OPEN', label: 'Tất cả đang thi' }}
                                empty={<EmptyState compact icon={<CalendarOutlined />} title="Không có kỳ thi nào đang mở" />}
                            >
                                {open.data.content.slice(0, SHORT_LIST).map((session) => (
                                    <SessionRow
                                        key={session.id}
                                        session={session}
                                        note={`${session.finishedCount}/${session.participantCount} đã nộp`}
                                        time={openTime(session, now)}
                                    />
                                ))}
                            </OverviewPanel>
                        )}
                        {scheduled.data !== undefined && (
                            <OverviewPanel
                                title="Sắp tới"
                                all={{ to: '/admin/sessions?status=SCHEDULED', label: 'Tất cả sắp tới' }}
                                empty={<EmptyState compact icon={<CalendarOutlined />} title="Chưa có kỳ thi nào được lên lịch" />}
                            >
                                {scheduled.data.content.slice(0, SHORT_LIST).map((session) => (
                                    <SessionRow
                                        key={session.id}
                                        session={session}
                                        note={formatRelativeRange(session.startAt, session.endAt)}
                                        time={opensIn(session.startAt, now)}
                                    />
                                ))}
                            </OverviewPanel>
                        )}
                    </div>
                </>
            )}

            <div className={styles.stats}>
                <StatGroup title="Tài khoản" query={users}>
                    {(u) => [
                        { label: 'Học sinh', value: u.students, to: '/admin/users?role=STUDENT' },
                        { label: 'Giáo viên', value: u.teachers, to: '/admin/users?role=TEACHER' },
                        { label: 'Quản trị viên', value: u.admins, to: '/admin/users?role=ADMIN' },
                        { label: 'Chờ duyệt', value: u.pending, to: '/admin/users?status=PENDING' },
                        { label: 'Đã khóa', value: u.locked, to: '/admin/users?status=LOCKED' },
                    ]}
                </StatGroup>
                <StatGroup title="Kỳ thi" query={sessions}>
                    {(s) => [
                        { label: 'Đang mở', value: s.open, to: '/admin/sessions?status=OPEN' },
                        { label: 'Sắp diễn ra', value: s.scheduled, to: '/admin/sessions?status=SCHEDULED' },
                        { label: 'Đã kết thúc', value: s.closed, to: '/admin/sessions?status=CLOSED' },
                        { label: 'Đã hủy', value: s.cancelled, to: '/admin/sessions?status=CANCELLED' },
                    ]}
                </StatGroup>
                <StatGroup title="Ngân hàng đề" query={exams}>
                    {(e) => [
                        { label: 'Đề thi', value: e.exams, to: '/admin/exams' },
                        { label: 'Câu hỏi', value: e.questions },
                    ]}
                </StatGroup>
            </div>
        </Flex>
    );
}

function useSessions(status: 'OPEN' | 'SCHEDULED', sort: string) {
    return useQuery({
        queryKey: ['admin', 'sessions', 'overview', status],
        queryFn: () => listAllSessions(0, { teacherId: null, status, keyword: '', sort }),
        refetchInterval: POLL_MS,
    });
}

function openTime(session: AdminSession, now: Date): string {
    const { text } = timeLeft(session.endAt, now);
    return Date.parse(session.endAt) <= now.getTime() ? text : `Còn ${text}`;
}

/** Quản trị viên không vào được từng kỳ thi (ADR-0030), nên dòng mở danh sách đã lọc sẵn trạng thái. */
function SessionRow({ session, note, time }: { session: AdminSession; note: string; time: string | null }) {
    return (
        <OverviewRow
            to={`/admin/sessions?status=${session.status}`}
            lead={<DateLeaf iso={session.startAt} live={session.status === 'OPEN'} />}
            title={session.title}
            note={`${session.teacherName ?? 'Giáo viên đã xóa'} · ${note}`}
            extra={time !== null && <span className={overview.opens}>{time}</span>}
        />
    );
}

/** Duyệt ngay tại chỗ; từ chối nằm trong menu ⋯ vì hiếm hơn và phải xác nhận. */
function PendingUsers({ users, total }: { users: AdminUser[]; total: number }) {
    const { message } = App.useApp();
    const queryClient = useQueryClient();
    const approve = useMutation({
        mutationFn: (user: AdminUser) => changeUserStatus(user.id, 'approve'),
        onSuccess: (_, user) => message.success(`Đã duyệt ${user.fullName}`),
        onError: (error) => message.error(error.message),
        // Lỗi thường do người khác vừa duyệt: tải lại để danh sách đúng.
        onSettled: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
    });

    return (
        <section aria-labelledby="overview-pending" className={overview.attention}>
            <div className={overview.panelHead}>
                <h2 id="overview-pending" className={overview.sectionTitle}>Chờ duyệt</h2>
                {total > users.length && (
                    <Link to="/admin/users?status=PENDING" className={overview.all}>Xem cả {total} tài khoản</Link>
                )}
            </div>
            <ul className={styles.pendingList}>
                {users.map((user) => (
                    <li key={user.id} className={styles.pendingRow}>
                        <span aria-hidden="true" className={overview.rowIcon}><UserAddOutlined /></span>
                        <span className={overview.rowMain}>
                            <span className={overview.rowTitle}>{user.fullName}</span>
                            <span className={overview.note}>
                                {ROLE_LABEL[user.role]} · {user.username} · đăng ký {formatDateTime(user.createdAt)}
                            </span>
                        </span>
                        <span className={styles.pendingActions}>
                            <Button
                                type="primary"
                                icon={<CheckOutlined />}
                                aria-label={`Duyệt ${user.fullName}`}
                                loading={approve.isPending && approve.variables.id === user.id}
                                disabled={approve.isPending}
                                onClick={() => approve.mutate(user)}
                            >
                                Duyệt
                            </Button>
                            <UserRowActions user={user} />
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

type Stat = { label: string; value: number; to?: string };

type StatQuery<T> = { data: T | undefined; error: Error | null; refetch: () => unknown };

/** Số liệu tham khảo, mỗi nhóm một khung gọn; dòng bấm được thì mở danh sách đã lọc sẵn. */
function StatGroup<T>({ title, query, children }: { title: string; query: StatQuery<T>; children: (data: T) => Stat[] }) {
    let body: ReactNode;
    if (query.error !== null) {
        body = <QueryError error={query.error} onRetry={() => void query.refetch()} />;
    } else if (query.data === undefined) {
        body = <Skeleton active paragraph={{ rows: 3 }} title={false} />;
    } else {
        body = (
            <ul className={overview.rows}>
                {children(query.data).map(({ label, value, to }) => {
                    const content = (
                        <>
                            <span className={styles.statLabel}>{label}</span>
                            <span className={styles.statValue}>{value.toLocaleString('vi-VN')}</span>
                        </>
                    );
                    return (
                        <li key={label}>
                            {to === undefined
                                ? <div className={styles.stat}>{content}</div>
                                : <Link to={to} className={styles.statLink}>{content}</Link>}
                        </li>
                    );
                })}
            </ul>
        );
    }
    return (
        <section aria-label={title} className={overview.panel}>
            <h2 className={overview.sectionTitle}>{title}</h2>
            {body}
        </section>
    );
}
