import { useState } from 'react';
import { App, Button, Pagination, Skeleton } from 'antd';
import { ArrowRightOutlined, CalendarOutlined } from '@ant-design/icons';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { EmptyState } from '../../shared/EmptyState';
import { QueryError } from '../../shared/QueryError';
import { formatRelativeRange, SESSION_STATUS_LABEL } from '../sessions/format';
import { joinAssignedSession, listMySessions, mySessionsKey, PAGE_SIZE, type MySession } from './api';
import { ATTEMPT_LABEL } from './labels';
import styles from './MySessions.module.css';
import { nextStep } from './nextStep';

/** Tab "Sắp tới": kỳ thi chưa mở, đang mở mà chưa làm, và bài đang làm dở; việc gần nhất lên đầu. Có `classroomId` thì chỉ của lớp đó. */
export function UpcomingList({ classroomId }: { classroomId?: number }) {
    const [page, setPage] = useState(0);
    const sessions = useQuery({
        queryKey: mySessionsKey('UPCOMING', page, classroomId),
        queryFn: () => listMySessions('UPCOMING', page, classroomId),
        placeholderData: keepPreviousData,
        // Không polling (ADR-0024): tải khi vào trang, khi quay lại tab, và sau khi tham gia, bắt đầu hay nộp
        // bài. Thẻ có cũ thì nút "Vào phòng chờ" vẫn đúng; phòng chờ nhận tin kỳ thi mở qua SSE.
    });
    const data = sessions.data;

    return (
        <section aria-label="Kỳ thi sắp tới">
            {sessions.isError && <QueryError error={sessions.error} onRetry={() => void sessions.refetch()} />}
            {sessions.isPending && <Skeleton active paragraph={{ rows: 4 }} />}
            {data !== undefined && data.content.length === 0 && (
                <div className={styles.emptyCard}>
                    <EmptyState
                        compact
                        icon={<CalendarOutlined />}
                        title="Chưa có kỳ thi nào sắp tới"
                        description={classroomId === undefined
                            ? 'Kỳ thi bạn tham gia hoặc được giao qua lớp sẽ hiện ở đây.'
                            : 'Kỳ thi giáo viên giao cho lớp sẽ hiện ở đây.'}
                    />
                </div>
            )}
            {data !== undefined && data.content.length > 0 && (
                <>
                    <ul className={styles.list}>
                        {byUrgency(data.content).map((session) => (
                            <SessionCard key={session.id} session={session} inClassroom={classroomId !== undefined} />
                        ))}
                    </ul>
                    <Pagination
                        className={styles.pagination}
                        current={data.page + 1}
                        pageSize={PAGE_SIZE}
                        total={data.totalElements}
                        hideOnSinglePage
                        showSizeChanger={false}
                        onChange={(next) => setPage(next - 1)}
                    />
                </>
            )}
        </section>
    );
}

/** Bài đang làm dở lên đầu, rồi kỳ thi đang mở, rồi kỳ thi sắp tới; cùng loại thì giữ thứ tự của máy chủ. */
function byUrgency(sessions: MySession[]): MySession[] {
    const rank = (s: MySession) => (s.attemptStatus === 'IN_PROGRESS' ? 0 : s.status === 'OPEN' ? 1 : 2);
    return [...sessions].sort((a, b) => rank(a) - rank(b));
}

/** Thẻ của tab "Sắp tới"; bài đã làm xong nằm ở tab lịch sử nên thẻ không hiện điểm. */
function SessionCard({ session, inClassroom }: { session: MySession; inClassroom: boolean }) {
    const start = new Date(session.startAt);
    const step = nextStep(session);
    const inProgress = session.attemptStatus === 'IN_PROGRESS';
    const open = session.status === 'OPEN';
    const cardClass = inProgress ? styles.cardInProgress : open ? styles.cardLive : styles.cardScheduled;
    const badgeClass = inProgress ? styles.statusWarning : open ? styles.statusLive : styles.statusScheduled;
    const label = session.attemptStatus === null
        ? SESSION_STATUS_LABEL[session.status]
        : ATTEMPT_LABEL[session.attemptStatus];

    return (
        <li className={cardClass}>
            <div aria-hidden="true" className={styles.dateLeaf}>
                <div className={styles.dateMonth}>Tháng {start.getMonth() + 1}</div>
                <div className={styles.dateDay}>{start.getDate()}</div>
            </div>
            <div className={styles.cardBody}>
                <div className={styles.cardHeadLine}>
                    <div className={styles.cardTitle}>{session.title}</div>
                    <span className={badgeClass}>
                        <span aria-hidden="true" className={styles.statusDot} />
                        {label}
                    </span>
                </div>
                <div className={styles.cardMeta}>{formatRelativeRange(session.startAt, session.endAt)}</div>
                {!session.joined && !inClassroom && <div className={styles.muted}>Giáo viên giao cho lớp của bạn, không cần nhập mã.</div>}
                {step.note !== null && <div className={styles.muted}>{step.note}</div>}
            </div>
            {step.to !== null && !session.joined && <JoinAssignedButton session={session} primary={step.primary} label={step.label} />}
            {step.to !== null && session.joined && (
                <Link to={step.to} className={step.primary ? styles.primaryLink : styles.secondaryLink}>
                    <span>{step.label}</span>
                    <ArrowRightOutlined aria-hidden="true" className={styles.linkArrow} />
                </Link>
            )}
        </li>
    );
}

/** Kỳ thi được giao mà chưa vào: ghi tên vào kỳ thi rồi mới mở phòng chờ. */
function JoinAssignedButton({ session, primary, label }: { session: MySession; primary: boolean; label: string }) {
    const { message } = App.useApp();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const join = useMutation({
        mutationFn: () => joinAssignedSession(session.id),
        onSuccess: (joined) => {
            queryClient.setQueryData(['my-session', joined.id], joined);
            navigate(`/student/sessions/${joined.id}`);
        },
        onError: (error) => message.error(error.message),
        // Lỗi thường do giáo viên vừa khóa, đóng kỳ thi hay bỏ lớp: tải lại để thẻ đúng trạng thái.
        onSettled: () => void queryClient.invalidateQueries({ queryKey: ['my-sessions'] }),
    });

    return (
        <Button type={primary ? 'primary' : 'default'} loading={join.isPending} onClick={() => join.mutate()}>
            {label}
            <ArrowRightOutlined aria-hidden="true" className={styles.linkArrow} />
        </Button>
    );
}
