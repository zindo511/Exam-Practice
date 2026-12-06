import { Button, Skeleton, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useQuery } from '@tanstack/react-query';
import { cardTableClass, labelCell } from '../../shared/cardTable';
import { QueryError } from '../../shared/QueryError';
import { listStudentAttempts, type AttemptListItem } from './api';
import { ATTEMPT_STATUS_LABEL, formatDateTime, formatScore } from './format';
import styles from './Sessions.module.css';

type Props = {
    sessionId: number;
    studentId: number;
    totalQuestions: number;
    /** Lần đang được tính điểm (cao nhất), để đánh dấu trong danh sách. */
    bestScore: number | null;
    onView: (attemptId: number) => void;
};

/** Các lần làm của một học sinh (ADR-0026), mở ra từ dòng của học sinh đó trong bảng điểm. */
export function StudentAttemptList({ sessionId, studentId, totalQuestions, bestScore, onView }: Props) {
    const attempts = useQuery({
        queryKey: ['session-student-attempts', sessionId, studentId],
        queryFn: () => listStudentAttempts(sessionId, studentId),
    });

    if (attempts.isPending) {
        return <Skeleton active paragraph={{ rows: 2 }} />;
    }
    if (attempts.isError) {
        return <QueryError error={attempts.error} onRetry={() => void attempts.refetch()} />;
    }

    // Lần tính điểm là lần sớm nhất đạt điểm cao nhất, giống backend.
    const best = attempts.data.find((a) => bestScore !== null && a.score === bestScore);
    const columns: ColumnsType<AttemptListItem> = [
        {
            title: 'Lần',
            key: 'number',
            width: 80,
            render: (_, a) => <span className={styles.studentName}>Lần {a.attemptNumber}</span>,
        },
        {
            title: 'Trạng thái',
            key: 'status',
            width: 140,
            ...labelCell('Trạng thái'),
            render: (_, a) => (
                <span className={styles[`attemptTag_${a.status}`]}>{ATTEMPT_STATUS_LABEL[a.status]}</span>
            ),
        },
        {
            title: 'Số câu đúng',
            key: 'correct',
            width: 120,
            ...labelCell('Số câu đúng'),
            render: (_, a) => (
                <span className={styles.tabular}>
                    {a.correctCount === null ? '—' : `${a.correctCount}/${totalQuestions}`}
                </span>
            ),
        },
        {
            title: 'Điểm',
            key: 'score',
            width: 160,
            ...labelCell('Điểm'),
            render: (_, a) => (a.score === null ? '—' : (
                <span className={styles.scoreCell}>
                    <span className={styles.tabular}>
                        {a === best ? <strong>{formatScore(a.score)}</strong> : formatScore(a.score)}
                    </span>
                    {a === best && <span className={styles.bestBadge}>Tính điểm</span>}
                </span>
            )),
        },
        {
            title: 'Bắt đầu lúc',
            key: 'startedAt',
            width: 170,
            ...labelCell('Bắt đầu lúc'),
            render: (_, a) => <span className={styles.tabular}>{formatDateTime(a.startedAt)}</span>,
        },
        {
            title: 'Kết thúc lúc',
            key: 'submittedAt',
            width: 170,
            ...labelCell('Kết thúc lúc'),
            render: (_, a) => (
                <span className={styles.tabular}>
                    {a.submittedAt === null ? '—' : formatDateTime(a.submittedAt)}
                </span>
            ),
        },
        {
            key: 'actions',
            width: 110,
            align: 'right',
            render: (_, a) => (
                <Button size="small" aria-label={`Xem bài lần ${a.attemptNumber}`} onClick={() => onView(a.attemptId)}>
                    Xem bài
                </Button>
            ),
        },
    ];

    return (
        <Table<AttemptListItem>
            className={cardTableClass}
            rowKey="attemptId"
            size="small"
            columns={columns}
            dataSource={attempts.data}
            pagination={false}
        />
    );
}
