import { Skeleton } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { QueryError } from '../../shared/QueryError';
import { formatDateTime, formatScore } from '../sessions/format';
import { listMyAttempts } from './api';
import { ATTEMPT_LABEL } from './labels';
import styles from './MySessions.module.css';
import { scoreLevel } from './scoreLevel';

/** Các lần mình đã làm trong kỳ thi (ADR-0026), để xem tiến bộ qua từng lần. */
export function MyAttemptList({ sessionId, maxScore }: { sessionId: number; maxScore: number }) {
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
    return (
        <ol className={styles.attemptList}>
            {attempts.data.map((a) => {
                const level = a.score !== null ? scoreLevel(a.score, maxScore) : null;
                return (
                    <li key={a.attemptId} className={styles.attemptRow}>
                        <div className={styles.attemptMain}>
                            <Link to={`/student/attempts/${a.attemptId}`} className={styles.attemptLink}>
                                Lần {a.attemptNumber}
                            </Link>
                            {a.submittedAt !== null && (
                                <span className={styles.attemptTime}>{formatDateTime(a.submittedAt)}</span>
                            )}
                        </div>
                        {a.score !== null && level !== null ? (
                            <span className={`${styles.attemptScoreBadge} ${styles[`score_${level}`]}`}>
                                <strong>{formatScore(a.score)}</strong>/{maxScore}
                            </span>
                        ) : (
                            <span className={styles.attemptStatusBadge}>{ATTEMPT_LABEL[a.status]}</span>
                        )}
                    </li>
                );
            })}
        </ol>
    );
}
