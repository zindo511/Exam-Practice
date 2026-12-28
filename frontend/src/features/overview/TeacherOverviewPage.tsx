import { useState } from 'react';
import { Button, Flex, Skeleton } from 'antd';
import {
    CalendarOutlined,
    CheckCircleOutlined,
    ClockCircleOutlined,
    EyeOutlined,
    PlusOutlined,
    TeamOutlined,
    WarningOutlined,
} from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { DateLeaf } from '../../shared/DateLeaf';
import { EmptyState } from '../../shared/EmptyState';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { StatusTag } from '../../shared/StatusTag';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { useNow } from '../../shared/useNow';
import { CLASSROOMS_KEY, listClassrooms, type Classroom } from '../classrooms/api';
import { GettingStarted, useIsNewTeacher } from '../onboarding/GettingStarted';
import { listTopSessions, type Session } from '../sessions/api';
import { opensIn, timeLeft } from '../sessions/countdown';
import { CreateSessionDialog } from '../sessions/CreateSessionDialog';
import { formatRelativeRange, formatTime } from '../sessions/format';
import { AccessCode } from '../sessions/SessionCards';
import { SessionStatusTag } from '../sessions/SessionStatusTag';
import { OverviewPanel, OverviewRow, Today } from './OverviewPanel';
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
    const now = useNow();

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

    const pending = queries.some((query) => query.isPending);
    const openCount = open.data?.length ?? 0;
    const taskCount = waiting.length + unusable.length;
    const summary = [
        openCount > 0 ? `${openCount} kỳ thi đang mở` : '',
        taskCount > 0 ? `${taskCount} việc cần xử lý` : '',
    ].filter((part) => part !== '').join(', ');

    return (
        <Flex vertical gap={24}>
            <PageHeader
                title="Tổng quan"
                subtitle={(
                    <>
                        <Today now={now} />
                        {!pending && summary !== '' && <> · <strong className={styles.summary}>{summary}</strong></>}
                    </>
                )}
                // Đang có kỳ thi thì việc chính là giám sát, nên nút tạo nhường màu đậm cho nút Giám sát.
                extra={(
                    <Button
                        type={open.data?.length === 0 ? 'primary' : 'default'}
                        icon={<PlusOutlined />}
                        onClick={() => setCreating(true)}
                    >
                        Tạo kỳ thi
                    </Button>
                )}
            />

            {newTeacher && <GettingStarted />}

            {failed.length > 0 && (
                <QueryError error={failed[0]!.error!} onRetry={() => failed.forEach((query) => void query.refetch())} />
            )}

            {pending ? <OverviewSkeleton /> : (
                <>
                    {open.data !== undefined && open.data.length > 0 && <OpenSessions sessions={open.data} now={now} />}

                    {taskCount > 0 && <Attention classrooms={waiting} sessions={unusable} />}

                    {!hideEmptyLists && (
                        <div className={styles.columns}>
                            {scheduled.data !== undefined && (
                                <OverviewPanel
                                    title="Sắp tới"
                                    all={{ to: '/teacher/sessions', label: 'Tất cả kỳ thi' }}
                                    empty={(
                                        <EmptyState
                                            compact
                                            icon={<CalendarOutlined />}
                                            title="Chưa có kỳ thi nào được lên lịch"
                                            description="Bấm Tạo kỳ thi ở đầu trang, chọn đề rồi đặt giờ mở và giờ đóng."
                                        />
                                    )}
                                >
                                    {scheduled.data.slice(0, SHORT_LIST).map((session) => (
                                        <UpcomingRow key={session.id} session={session} now={now} />
                                    ))}
                                </OverviewPanel>
                            )}
                            {closed.data !== undefined && (
                                <OverviewPanel
                                    title="Vừa kết thúc"
                                    all={{ to: '/teacher/sessions', label: 'Tất cả kỳ thi' }}
                                    empty={(
                                        <EmptyState
                                            compact
                                            icon={<CheckCircleOutlined />}
                                            title="Chưa có kỳ thi nào kết thúc"
                                            description="Kỳ thi đóng xong sẽ hiện ở đây để bạn mở nhanh bảng điểm."
                                        />
                                    )}
                                >
                                    {closed.data.map((session) => <ClosedRow key={session.id} session={session} />)}
                                </OverviewPanel>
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

/** Khung chờ cùng bố cục với trang thật, để nội dung hiện ra không làm trang nhảy. */
function OverviewSkeleton() {
    return (
        <div className={styles.columns} aria-busy="true" aria-label="Đang tải">
            {[0, 1].map((column) => (
                <div key={column} className={styles.panel}>
                    <Skeleton active title={{ width: 120 }} paragraph={{ rows: 5 }} />
                </div>
            ))}
        </div>
    );
}

function OpenSessions({ sessions, now }: { sessions: Session[]; now: Date }) {
    return (
        <section aria-labelledby="overview-open" className={styles.section}>
            <h2 id="overview-open" className={styles.sectionTitle}>Đang thi</h2>
            <ul className={styles.openList}>
                {sessions.map((session) => <OpenCard key={session.id} session={session} now={now} />)}
            </ul>
        </section>
    );
}

/** Hai con số giáo viên cần liếc qua khi đang coi thi, còn bao lâu và bao nhiêu em đã nộp, to nhất trong thẻ. */
function OpenCard({ session, now }: { session: Session; now: Date }) {
    const left = timeLeft(session.endAt, now);
    const { finishedCount: finished, participantCount: joined } = session;
    const allDone = joined > 0 && finished >= joined;
    return (
        <li className={left.closingSoon ? styles.openCardSoon : styles.openCard}>
            <div className={styles.openHead}>
                <div className={styles.openHeadText}>
                    <Link to={`/teacher/sessions/${session.id}`} className={styles.openTitle}>{session.title}</Link>
                    <span className={styles.note}>
                        {session.accessMode === 'CLASS' ? session.classrooms.map((c) => c.name).join(', ') : 'Ai có mã đều vào được'}
                    </span>
                </div>
                {left.closingSoon
                    ? <StatusTag tone="warning" icon={<ClockCircleOutlined aria-hidden="true" />}>Sắp hết giờ</StatusTag>
                    : <SessionStatusTag status={session.status} />}
            </div>

            <dl className={styles.metrics}>
                <div className={styles.metric}>
                    <dt>Còn lại</dt>
                    <dd className={styles.metricValue}>{left.text}</dd>
                    <dd className={styles.note}>Đóng lúc {formatTime(session.endAt)}</dd>
                </div>
                <div className={styles.metric}>
                    <dt>Đã nộp</dt>
                    <dd className={styles.metricValue}>{finished}/{joined}</dd>
                    <dd className={styles.note}>
                        {joined === 0 ? 'Chưa có ai vào thi' : (
                            <>
                                <span className={styles.track} aria-hidden="true">
                                    <span
                                        className={allDone ? styles.fillDone : styles.fill}
                                        style={{ width: `${Math.round((finished / joined) * 100)}%` }}
                                    />
                                </span>
                                {allDone ? 'Tất cả đã nộp' : `Còn ${joined - finished} em chưa nộp`}
                            </>
                        )}
                    </dd>
                </div>
            </dl>

            <div className={styles.openFoot}>
                <div className={styles.code}><AccessCode session={session} /></div>
                <Link
                    to={`/teacher/sessions/${session.id}/monitor`}
                    className={styles.monitorLink}
                    aria-label={`Giám sát ${session.title}`}
                >
                    <EyeOutlined aria-hidden="true" /> Giám sát
                </Link>
            </div>
        </li>
    );
}

function Attention({ classrooms, sessions }: { classrooms: Classroom[]; sessions: Session[] }) {
    return (
        <section aria-labelledby="overview-attention" className={styles.attention}>
            <h2 id="overview-attention" className={styles.sectionTitle}>Cần xử lý</h2>
            <ul className={styles.attentionRows}>
                {sessions.map((session) => (
                    <OverviewRow
                        key={`session-${session.id}`}
                        to={`/teacher/sessions/${session.id}`}
                        lead={<span aria-hidden="true" className={styles.rowIcon}><WarningOutlined /></span>}
                        title={session.title}
                        note={`Đề không còn dùng được, kỳ thi sẽ bị hủy khi tới giờ mở (${formatRelativeRange(session.startAt, session.endAt)}).`}
                        aside={<span className={styles.action}>Xem</span>}
                    />
                ))}
                {classrooms.map((classroom) => (
                    <OverviewRow
                        key={`class-${classroom.id}`}
                        to={`/teacher/classrooms/${classroom.id}`}
                        lead={<span aria-hidden="true" className={styles.rowIcon}><TeamOutlined /></span>}
                        title={classroom.name}
                        note={`${classroom.pendingCount} học sinh chờ duyệt vào lớp`}
                        aside={<span className={styles.action}>Duyệt</span>}
                    />
                ))}
            </ul>
        </section>
    );
}

function UpcomingRow({ session, now }: { session: Session; now: Date }) {
    const opens = opensIn(session.startAt, now);
    const audience = session.accessMode === 'CLASS'
        ? session.classrooms.map((c) => c.name).join(', ')
        : `Mã ${session.accessCode}`;
    return (
        <OverviewRow
            to={`/teacher/sessions/${session.id}`}
            lead={<DateLeaf iso={session.startAt} />}
            title={session.title}
            note={`${formatRelativeRange(session.startAt, session.endAt)} · ${audience}`}
            extra={opens !== null && <span className={styles.opens}>{opens}</span>}
        />
    );
}

function ClosedRow({ session }: { session: Session }) {
    const { finishedCount: finished, participantCount: joined } = session;
    return (
        <OverviewRow
            to={`/teacher/sessions/${session.id}`}
            // Mở thẳng tới bảng điểm của kỳ thi.
            state={{ scrollTo: 'results' }}
            lead={<DateLeaf iso={session.closedAt ?? session.endAt} />}
            title={session.title}
            note={`Đóng lúc ${formatTime(session.closedAt ?? session.endAt)} · ${joined === 0 ? 'Không ai thi' : `${finished}/${joined} đã nộp`}`}
            aside={joined > 0 && <span className={styles.action}>Xem điểm</span>}
        />
    );
}
