import { Skeleton } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { QueryError } from '../../shared/QueryError';
import { StatusTag } from '../../shared/StatusTag';
import { formatDateTime, formatScore } from '../sessions/format';
import { listMyAttempts } from './api';
import { ATTEMPT_LABEL } from './labels';
import styles from './MySessions.module.css';
import type { BackState } from './nextStep';
import { scoreLevel } from './scoreLevel';

type Props = {
    sessionId: number;
    maxScore: number;
    /** Điểm cao nhất của học sinh trong kỳ thi, để đánh dấu lần tính điểm khi có từ 2 lần có điểm. */
    bestScore?: number | null;
    /** Đường dẫn lịch sử điểm đang xem, để nút quay lại từ bài làm về đúng trang. */
    back?: string;
};

/** Các lần mình đã làm trong kỳ thi (ADR-0026), để xem tiến bộ qua từng lần. */
export function MyAttemptList({ sessionId, maxScore, bestScore = null, back }: Props) {
    const attempts = useQuery({
        queryKey: ['my-attempts', sessionId],
        queryFn: () => listMyAttempts(sessionId),
    });

    if (attempts.isPending) {
        return <Skeleton active paragraph={{ rows: 2 }} />;
    }
    if (attempts.isError) {
        return <QueryError error={attempts.error} onRetry={() => void attempts.refetch()} />;
    }
    const scoredCount = attempts.data.filter((a) => a.score !== null).length;
    const best = scoredCount > 1 && bestScore !== null
        ? attempts.data.find((a) => a.score === bestScore)
        : undefined;
    const linkState: BackState | undefined = back === undefined ? undefined : { back };

    return (
        <ol className={styles.attemptList}>
            {attempts.data.map((a) => {
                const level = a.score !== null ? scoreLevel(a.score, maxScore) : null;
                const isBest = a === best;
                return (
                    <li key={a.attemptId} className={styles.attemptRow}>
                        <div className={styles.attemptMain}>
                            <Link to={`/student/attempts/${a.attemptId}`} state={linkState} className={styles.attemptLink}>
                                Lần {a.attemptNumber}
                            </Link>
                            {isBest && <span className={styles.attemptBestBadge}>Cao nhất</span>}
                            {a.submittedAt !== null && (
                                <span className={styles.attemptTime}>{formatDateTime(a.submittedAt)}</span>
                            )}
                        </div>
                        <div className={styles.attemptRight}>
                            {a.score !== null && level !== null ? (
                                <span className={`${styles.attemptScoreBadge} ${styles[`score_${level}`]}`}>
                                    <strong>{formatScore(a.score)}</strong>/{maxScore}
                                </span>
                            ) : (
                                <StatusTag tone="neutral">{ATTEMPT_LABEL[a.status]}</StatusTag>
                            )}
                            <Link to={`/student/attempts/${a.attemptId}`} state={linkState} className={styles.attemptViewLink}>
                                Xem bài
                            </Link>
                        </div>
                    </li>
                );
            })}
        </ol>
    );
}
