import { useEffect, useState, type ReactNode } from 'react';
import { Button, Flex, Skeleton } from 'antd';
import { CalendarOutlined, EyeOutlined, PlusOutlined, RightOutlined, TeamOutlined, WarningOutlined } from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { EmptyState } from '../../shared/EmptyState';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { CLASSROOMS_KEY, listClassrooms, type Classroom } from '../classrooms/api';
import { GettingStarted, useIsNewTeacher } from '../onboarding/GettingStarted';
import { listTopSessions, type Session } from '../sessions/api';
import { CreateSessionDialog } from '../sessions/CreateSessionDialog';
import { formatDateTime, formatRelativeRange } from '../sessions/format';
import { AccessCode, SubmitProgress } from '../sessions/SessionCards';
import { closesIn } from './closesIn';
import styles from './TeacherOverviewPage.module.css';

/** Kỳ thi tự mở, tự đóng theo giờ và học sinh nộp liên tục, nên tải lại định kỳ. */
const POLL_MS = 30_000;

/** Số kỳ thi hiện ở "Sắp tới" và "Vừa kết thúc"; muốn xem hết thì sang trang Kỳ thi. */
const SHORT_LIST = 5;

/** Kỳ thi đang mở, và kỳ thi sắp tới được kiểm tra xem đề còn dùng được không. */
const LONG_LIST = 20;

/** Trang đầu của giáo viên: kỳ thi đang diễn ra và việc cần xử lý trước, rồi mới tới kỳ thi sắp tới và vừa xong. */
export function TeacherOverviewPage() {
    useDocumentTitle('Tổng quan');
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [creating, setCreating] = useState(false);
    const newTeacher = useIsNewTeacher();

    // Khóa bắt đầu bằng `sessions` để mọi thao tác với kỳ thi đều làm mới trang này.
    const open = useQuery({
        queryKey: ['sessions', 'overview', 'OPEN'],
        queryFn: () => listTopSessions('OPEN', 'endAt,asc', LONG_LIST),
        refetchInterval: POLL_MS,
    });
    const scheduled = useQuery({
        queryKey: ['sessions', 'overview', 'SCHEDULED'],
        queryFn: () => listTopSessions('SCHEDULED', 'startAt,asc', LONG_LIST),
        refetchInterval: POLL_MS,
    });
    const closed = useQuery({
        queryKey: ['sessions', 'overview', 'CLOSED'],
        queryFn: () => listTopSessions('CLOSED', 'closedAt,desc', SHORT_LIST),
        refetchInterval: POLL_MS,
    });
    const classrooms = useQuery({
        queryKey: [...CLASSROOMS_KEY, false],
        queryFn: () => listClassrooms(),
        refetchInterval: POLL_MS,
    });

    const queries = [open, scheduled, closed, classrooms];
    const failed = queries.filter((query) => query.isError);
    const waiting = (classrooms.data ?? []).filter((classroom) => classroom.pendingCount > 0);
    const unusable = (scheduled.data ?? []).filter((session) => session.examUsable === false);
    // Giáo viên mới: màn bắt đầu đã nói bước tiếp theo, không cần thêm hai khung trống.
    const hideEmptyLists = newTeacher && scheduled.data?.length === 0 && closed.data?.length === 0;

    return (
        <Flex vertical gap={24}>
            <PageHeader
                title="Tổng quan"
                extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>Tạo kỳ thi</Button>}
            />

            {newTeacher && <GettingStarted />}

            {failed.length > 0 && (
                <QueryError error={failed[0]!.error!} onRetry={() => failed.forEach((query) => void query.refetch())} />
            )}

            {queries.some((query) => query.isPending) ? <Skeleton active paragraph={{ rows: 8 }} /> : (
                <>
                    {open.data !== undefined && open.data.length > 0 && <OpenSessions sessions={open.data} />}

                    {(waiting.length > 0 || unusable.length > 0) && <Attention classrooms={waiting} sessions={unusable} />}

                    {!hideEmptyLists && (
                        <div className={styles.columns}>
                            {scheduled.data !== undefined && (
                                <SessionPanel
                                    title="Sắp tới"
                                    sessions={scheduled.data.slice(0, SHORT_LIST)}
                                    empty="Chưa có kỳ thi nào được lên lịch."
                                    describe={(session) => formatRelativeRange(session.startAt, session.endAt)}
                                    aside={(session) => session.classrooms.map((c) => c.name).join(', ') || session.accessCode}
                                />
                            )}
                            {closed.data !== undefined && (
                                <SessionPanel
                                    title="Vừa kết thúc"
                                    sessions={closed.data}
                                    empty="Chưa có kỳ thi nào kết thúc."
                                    describe={(session) => `Đóng lúc ${formatDateTime(session.closedAt ?? session.endAt)}`}
                                    aside={(session) => (session.participantCount === 0
                                        ? 'Không ai thi'
                                        : `${session.finishedCount}/${session.participantCount} đã nộp`)}
                                    // Mở thẳng tới bảng điểm của kỳ thi.
                                    linkState={{ scrollTo: 'results' }}
                                />
                            )}
                        </div>
                    )}
                </>
            )}

            {creating && (
                <CreateSessionDialog
                    onClose={() => setCreating(false)}
                    onCreated={(session) => {
                        void queryClient.invalidateQueries({ queryKey: ['sessions'] });
                        queryClient.setQueryData(['session', session.id], session);
                        navigate(`/teacher/sessions/${session.id}`);
                    }}
                />
            )}
        </Flex>
    );
}

function OpenSessions({ sessions }: { sessions: Session[] }) {
    // Dữ liệu tải lại mà không đổi thì trang không vẽ lại, nên thời gian còn lại cần nhịp riêng.
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 10_000);
        return () => window.clearInterval(timer);
    }, []);

    return (
        <section aria-labelledby="overview-open" className={styles.section}>
            <h2 id="overview-open" className={styles.sectionTitle}>Đang thi</h2>
            <ul className={styles.openList}>
                {sessions.map((session) => (
                    <li key={session.id} className={styles.openCard}>
                        <div className={styles.openHead}>
                            <Link to={`/teacher/sessions/${session.id}`} className={styles.openTitle}>{session.title}</Link>
                            <span className={styles.closing}>{closesIn(session.endAt, now)}</span>
                        </div>
                        {session.accessMode === 'CLASS' && (
                            <div className={styles.note}>Giao cho {session.classrooms.map((c) => c.name).join(', ')}</div>
                        )}
                        <div className={styles.openFoot}>
                            <SubmitProgress session={session} />
                            <div><AccessCode session={session} /></div>
                            <Link to={`/teacher/sessions/${session.id}/monitor`} className={styles.monitorLink}>
                                <EyeOutlined aria-hidden="true" /> Giám sát
                            </Link>
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function Attention({ classrooms, sessions }: { classrooms: Classroom[]; sessions: Session[] }) {
    return (
        <section aria-labelledby="overview-attention" className={styles.panel}>
            <h2 id="overview-attention" className={styles.sectionTitle}>Cần xử lý</h2>
            <ul className={styles.rows}>
                {sessions.map((session) => (
                    <Row
                        key={`session-${session.id}`}
                        to={`/teacher/sessions/${session.id}`}
                        icon={<WarningOutlined />}
                        title={session.title}
                        note={`${formatRelativeRange(session.startAt, session.endAt)}. Đề không còn dùng được: tới giờ kỳ thi sẽ bị hủy.`}
                    />
                ))}
                {classrooms.map((classroom) => (
                    <Row
                        key={`class-${classroom.id}`}
                        to={`/teacher/classrooms/${classroom.id}`}
                        icon={<TeamOutlined />}
                        title={classroom.name}
                        note={`${classroom.pendingCount} học sinh chờ duyệt vào lớp`}
                    />
                ))}
            </ul>
        </section>
    );
}

type SessionPanelProps = {
    title: string;
    sessions: Session[];
    empty: string;
    describe: (session: Session) => string;
    aside: (session: Session) => string;
    linkState?: object;
};

function SessionPanel({ title, sessions, empty, describe, aside, linkState }: SessionPanelProps) {
    return (
        <section aria-label={title} className={styles.panel}>
            <div className={styles.panelHead}>
                <h2 className={styles.sectionTitle}>{title}</h2>
                {sessions.length > 0 && <Link to="/teacher/sessions" className={styles.all}>Tất cả kỳ thi</Link>}
            </div>
            {sessions.length === 0 ? <EmptyState compact icon={<CalendarOutlined />} title={empty} /> : (
                <ul className={styles.rows}>
                    {sessions.map((session) => (
                        <Row
                            key={session.id}
                            to={`/teacher/sessions/${session.id}`}
                            state={linkState}
                            title={session.title}
                            note={describe(session)}
                            aside={aside(session)}
                        />
                    ))}
                </ul>
            )}
        </section>
    );
}

type RowProps = { to: string; state?: object; icon?: ReactNode; title: string; note: string; aside?: string };

/** Một dòng bấm được cả hàng. */
function Row({ to, state, icon, title, note, aside }: RowProps) {
    return (
        <li>
            <Link to={to} state={state} className={styles.row}>
                {icon !== undefined && <span aria-hidden="true" className={styles.rowIcon}>{icon}</span>}
                <span className={styles.rowMain}>
                    <span className={styles.rowTitle}>{title}</span>
                    <span className={styles.note}>{note}</span>
                </span>
                {aside !== undefined && <span className={styles.aside}>{aside}</span>}
                <RightOutlined aria-hidden="true" className={styles.chevron} />
            </Link>
        </li>
    );
}
