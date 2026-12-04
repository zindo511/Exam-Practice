import { Alert, Button, Skeleton } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { formatDateTime, formatScore } from '../sessions/format';
import { listMyAttempts } from './api';
import { ATTEMPT_LABEL } from './labels';
import styles from './MySessions.module.css';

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
        return (
            <Alert
                type="error"
                showIcon
                title={attempts.error.message}
                action={<Button onClick={() => void attempts.refetch()}>Thử lại</Button>}
            />
        );
    }
    return (
        <ol className={styles.attemptList}>
            {attempts.data.map((a) => (
                <li key={a.attemptId}>
                    <Link to={`/student/attempts/${a.attemptId}`}>Lần {a.attemptNumber}</Link>
                    {' – '}
                    {a.score !== null
                        ? <><strong>{formatScore(a.score)}</strong>/{maxScore}</>
                        : <span className={styles.muted}>{ATTEMPT_LABEL[a.status]}</span>}
                    {a.submittedAt !== null && <span className={styles.muted}>, {formatDateTime(a.submittedAt)}</span>}
                </li>
            ))}
        </ol>
    );
}
