import { useState } from 'react';
import { App, Button, Pagination, Skeleton } from 'antd';
import { ArrowRightOutlined, CalendarOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { DateLeaf } from '../../shared/DateLeaf';
import { EmptyState } from '../../shared/EmptyState';
import { QueryError } from '../../shared/QueryError';
import { useNow } from '../../shared/useNow';
import { opensIn, timeLeft } from '../sessions/countdown';
import { formatRelativeRange, SESSION_STATUS_LABEL } from '../sessions/format';
import { joinAssignedSession, listMySessions, mySessionsKey, PAGE_SIZE, type MySession } from './api';
import { ATTEMPT_LABEL } from './labels';
import styles from './MySessions.module.css';
import { nextStep } from './nextStep';

/** Tab "Sắp tới": kỳ thi chưa mở, đang mở mà chưa làm, và bài đang làm dở; việc gần nhất lên đầu. Có `classroomId` thì chỉ của lớp đó. */
export function UpcomingList({ classroomId }: { classroomId?: number }) {
    const [page, setPage] = useState(0);
    const now = useNow();
    const sessions = useQuery({
        queryKey: mySessionsKey('UPCOMING', page, classroomId),
        queryFn: () => listMySessions('UPCOMING', page, classroomId),
        placeholderData: keepPreviousData,
        // Không polling (ADR-0024): tải khi vào trang, khi quay lại tab, và sau khi tham gia, bắt đầu hay nộp
        // bài. Thẻ có cũ thì nút "Vào phòng chờ" vẫn đúng; phòng chờ nhận tin kỳ thi mở qua SSE.
    });
    const data = sessions.data;
    const live = byUrgency((data?.content ?? []).filter(isLive));
    const later = (data?.content ?? []).filter((session) => !isLive(session));
    const cards = (list: MySession[]) => (
        <ul className={styles.list}>
            {list.map((session) => (
                <SessionCard key={session.id} session={session} inClassroom={classroomId !== undefined} now={now} />
            ))}
        </ul>
    );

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
                    {/* Có kỳ thi đang diễn ra thì tách riêng, để học sinh vào trang là thấy ngay. */}
                    {live.length > 0 && (
                        <section aria-labelledby="live-sessions" className={styles.liveGroup}>
                            <h2 id="live-sessions" className={styles.groupHeading}>Đang diễn ra</h2>
                            {cards(live)}
                        </section>
                    )}
                    {live.length > 0 && later.length > 0 && <h2 className={styles.groupHeading}>Chưa tới giờ</h2>}
                    {later.length > 0 && cards(later)}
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

/** Làm được ngay: kỳ thi đang mở, hoặc bài đang làm dở. */
function isLive(session: MySession): boolean {
    return session.status === 'OPEN' || session.attemptStatus === 'IN_PROGRESS';
}

/** Bài đang làm dở lên đầu; cùng loại thì kỳ thi đóng sớm hơn đứng trước. */
function byUrgency(sessions: MySession[]): MySession[] {
    const rank = (s: MySession) => (s.attemptStatus === 'IN_PROGRESS' ? 0 : 1);
    return [...sessions].sort((a, b) => rank(a) - rank(b) || Date.parse(a.endAt) - Date.parse(b.endAt));
}

/** Thẻ của tab "Sắp tới"; bài đã làm xong nằm ở tab lịch sử nên thẻ không hiện điểm. */
function SessionCard({ session, inClassroom, now }: { session: MySession; inClassroom: boolean; now: Date }) {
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
            <DateLeaf iso={session.startAt} live={open} />
            <div className={styles.cardBody}>
                <div className={styles.cardHeadLine}>
                    <div className={styles.cardTitle}>{session.title}</div>
                    <span className={badgeClass}>
                        <span aria-hidden="true" className={styles.statusDot} />
                        {label}
                    </span>
                </div>
                <Countdown session={session} now={now} />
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

/**
 * Còn bao lâu tới giờ đóng (đang mở) hoặc giờ mở (trong 24 giờ tới). Danh sách không tự tải lại (ADR-0024), nên quá
 * giờ thì nói theo đồng hồ chứ không khẳng định trạng thái. Đây là giờ của kỳ thi, không phải giờ làm bài còn lại.
 */
function Countdown({ session, now }: { session: MySession; now: Date }) {
    if (!isLive(session)) {
        const opens = opensIn(session.startAt, now);
        return opens === null ? null : (
            <div className={styles.timeLeft}>
                <ClockCircleOutlined aria-hidden="true" /> {Date.parse(session.startAt) <= now.getTime() ? 'Đã tới giờ mở' : opens}
            </div>
        );
    }
    const left = timeLeft(session.endAt, now);
    return (
        <div className={left.closingSoon ? styles.timeLeftSoon : styles.timeLeft}>
            <ClockCircleOutlined aria-hidden="true" />{' '}
            {Date.parse(session.endAt) <= now.getTime() ? 'Đã tới giờ đóng' : `Kỳ thi đóng sau ${left.text}`}
        </div>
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
