import { Alert, Button, Skeleton, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useQuery } from '@tanstack/react-query';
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
        return (
            <Alert
                type="error"
                showIcon
                title={attempts.error.message}
                action={<Button onClick={() => void attempts.refetch()}>Thử lại</Button>}
            />
        );
    }

    // Lần tính điểm là lần sớm nhất đạt điểm cao nhất, giống backend.
    const best = attempts.data.find((a) => bestScore !== null && a.score === bestScore);
    const columns: ColumnsType<AttemptListItem> = [
        { title: 'Lần', key: 'number', width: 70, render: (_, a) => `Lần ${a.attemptNumber}` },
        {
            title: 'Trạng thái',
            key: 'status',
            width: 130,
            render: (_, a) => <span className={a.status === 'LOCKED' ? styles.warning : undefined}>{ATTEMPT_STATUS_LABEL[a.status]}</span>,
        },
        {
            title: 'Số câu đúng',
            key: 'correct',
            width: 120,
            render: (_, a) => (a.correctCount === null ? '—' : `${a.correctCount}/${totalQuestions}`),
        },
        {
            title: 'Điểm',
            key: 'score',
            width: 140,
            render: (_, a) => (a.score === null ? '—' : (
                <>
                    {a === best ? <strong>{formatScore(a.score)}</strong> : formatScore(a.score)}
                    {a === best && <span className={styles.muted}> (tính điểm)</span>}
                </>
            )),
        },
        { title: 'Bắt đầu lúc', key: 'startedAt', width: 170, render: (_, a) => formatDateTime(a.startedAt) },
        {
            title: 'Kết thúc lúc',
            key: 'submittedAt',
            width: 170,
            render: (_, a) => (a.submittedAt === null ? '—' : formatDateTime(a.submittedAt)),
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
            rowKey="attemptId"
            size="small"
            columns={columns}
            dataSource={attempts.data}
            pagination={false}
        />
    );
}
