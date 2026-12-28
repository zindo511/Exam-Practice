import { useState } from 'react';
import { Button, Pagination } from 'antd';
import { DownOutlined, HistoryOutlined, UpOutlined } from '@ant-design/icons';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useLocation, useSearchParams } from 'react-router';
import { EmptyState } from '../../shared/EmptyState';
import { QueryError } from '../../shared/QueryError';
import { CardListSkeleton } from '../../shared/Skeletons';
import { StatusTag } from '../../shared/StatusTag';
import { formatDateTime, formatScore } from '../sessions/format';
import { listMySessions, mySessionsKey, PAGE_SIZE, type MySession } from './api';
import { MyAttemptList } from './MyAttemptList';
import styles from './MySessions.module.css';
import { canRetake, pageFromParam, retakeLabel, type BackState } from './nextStep';
import { scoreLevel, scorePercent } from './scoreLevel';

/**
 * Lịch sử điểm ít khi đổi: nộp bài thì màn làm bài đã tự làm mới; còn lại chỉ đổi khi giáo viên công bố điểm hay
 * chấm lại. Nên coi là còn mới trong một phút, và không tải lại mỗi lần cửa sổ được focus.
 */
export const HISTORY_STALE_MS = 60_000;

/** Bài kết thúc bằng cách nào; kỳ thi không có bài làm thì nói lý do. */
function statusText(row: MySession): string {
    switch (row.attemptStatus) {
        case 'SUBMITTED':
            return 'Đã nộp';
        case 'EXPIRED':
            return 'Hết giờ, tự nộp';
        case 'LOCKED':
            return 'Bị khóa';
        case 'IN_PROGRESS':
            return 'Đang làm';
        case null:
            if (row.status === 'CANCELLED') {
                return 'Kỳ thi bị hủy';
            }
            return row.joined ? 'Không làm bài' : 'Vắng thi';
    }
}

/** Ô điểm bên trái thẻ: điểm lớn, thang điểm, thanh tỉ lệ; chưa công bố hoặc không làm bài thì nói rõ. */
function ScoreBox({ row }: { row: MySession }) {
    if (row.score === null) {
        return (
            <div className={styles.scoreBoxEmpty}>
                {row.attemptId === null ? '—' : 'Chưa công bố'}
            </div>
        );
    }
    const level = scoreLevel(row.score, row.maxScore);
    return (
        <div className={`${styles.scoreBox} ${styles[`score_${level}`]}`}>
            <div>
                <span className={styles.scoreValue}>{formatScore(row.score)}</span>
                <span className={styles.scoreMax}>/{row.maxScore}</span>
            </div>
            <div className={styles.scoreBar} aria-hidden="true">
                <span style={{ width: `${scorePercent(row.score, row.maxScore)}%` }} />
            </div>
        </div>
    );
}

/** Một kỳ thi trong lịch sử. `back` là trang lịch sử đang xem, để nút quay lại từ bài làm về đúng trang. */
function HistoryCard({ row, back }: { row: MySession; back: string }) {
    const [expanded, setExpanded] = useState(false);
    const attempted = row.attemptId !== null;
    const multiple = row.attemptCount > 1;
    const details = [
        statusText(row),
        row.submittedAt === null ? null : formatDateTime(row.submittedAt),
        row.correctCount === null ? null : `Đúng ${row.correctCount} câu`,
    ].filter((part) => part !== null);

    return (
        <li className={attempted ? styles.historyCard : styles.historyCardMuted}>
            <ScoreBox row={row} />
            <div className={styles.cardBody}>
                <div className={styles.cardTitle}>{row.title}</div>
                <div className={styles.historyMeta}>
                    {row.attemptStatus === 'LOCKED' ? <StatusTag tone="warning">{details[0]}</StatusTag> : <span>{details[0]}</span>}
                    {details.slice(1).map((part) => <span key={part}>{part}</span>)}
                </div>
                {/* Làm nhiều lần thì điểm là lần cao nhất (ADR-0026). */}
                {multiple && row.score !== null && (
                    <div className={styles.muted}>Điểm cao nhất trong {row.attemptCount} lần làm</div>
                )}
            </div>
            {attempted && (
                <div className={styles.historyActions}>
                    {multiple && (
                        <Button
                            className={styles.attemptsToggle}
                            icon={expanded ? <UpOutlined /> : <DownOutlined />}
                            iconPlacement="end"
                            aria-expanded={expanded}
                            onClick={() => setExpanded((open) => !open)}
                        >
                            {row.attemptCount} lần làm
                        </Button>
                    )}
                    <Link className={styles.secondaryLink} to={`/student/attempts/${row.attemptId}`} state={{ back } satisfies BackState}>
                        {multiple ? 'Xem lần mới nhất' : 'Xem bài làm'}
                    </Link>
                    {canRetake(row) && (
                        <Link className={styles.primaryLink} to={`/student/sessions/${row.id}`}>{retakeLabel(row)}</Link>
                    )}
                </div>
            )}
            {multiple && expanded && (
                <div className={styles.historyAttempts}>
                    <MyAttemptList sessionId={row.id} maxScore={row.maxScore} bestScore={row.score} back={back} />
                </div>
            )}
        </li>
    );
}

/**
 * Tab "Lịch sử điểm": bài đã làm xong, cùng kỳ thi đã đóng hay bị hủy mà học sinh không làm bài. Số trang nằm
 * trên URL (`?page=`, đếm từ 1), để mở bài làm rồi quay lại vẫn đúng trang. Có `classroomId` thì chỉ của lớp đó.
 */
export function HistoryList({ classroomId }: { classroomId?: number }) {
    const [searchParams, setSearchParams] = useSearchParams();
    const page = pageFromParam(searchParams.get('page'));
    const location = useLocation();

    function setPage(next: number): void {
        setSearchParams((old) => {
            const params = new URLSearchParams(old);
            if (next === 0) {
                params.delete('page');
            } else {
                params.set('page', String(next + 1));
            }
            return params;
        }, { replace: true });
    }

    const sessions = useQuery({
        queryKey: mySessionsKey('PAST', page, classroomId),
        queryFn: () => listMySessions('PAST', page, classroomId),
        placeholderData: keepPreviousData,
        staleTime: HISTORY_STALE_MS,
        refetchOnWindowFocus: false,
    });
    const data = sessions.data;

    return (
        <section aria-label="Lịch sử điểm">
            {sessions.isError && <QueryError error={sessions.error} onRetry={() => void sessions.refetch()} />}
            {sessions.isPending && <CardListSkeleton />}
            {data !== undefined && data.content.length === 0 && (
                <div className={styles.emptyCard}>
                    <EmptyState
                        compact
                        icon={<HistoryOutlined />}
                        title="Chưa có bài nào làm xong"
                        description="Các kỳ thi bạn đã nộp bài hoặc đã kết thúc sẽ hiện ở đây."
                    />
                </div>
            )}
            {data !== undefined && data.content.length > 0 && (
                <>
                    <ul className={styles.list} aria-busy={sessions.isFetching && sessions.isPlaceholderData}>
                        {data.content.map((row) => (
                            <HistoryCard key={row.id} row={row} back={location.pathname + location.search} />
                        ))}
                    </ul>
                    <Pagination
                        className={styles.pagination}
                        current={data.page + 1}
                        pageSize={PAGE_SIZE}
                        total={data.totalElements}
                        hideOnSinglePage
                        showSizeChanger={false}
                        showTotal={(total) => `${total} kỳ thi`}
                        onChange={(next) => setPage(next - 1)}
                    />
                </>
            )}
        </section>
    );
}
