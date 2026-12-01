import { useState } from 'react';
import { Alert, Button, Empty, Skeleton, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { formatDateTime, formatScore } from '../sessions/format';
import { listMySessions, PAGE_SIZE, type MySession } from './api';
import styles from './MySessions.module.css';

/** Trạng thái ngắn cho bảng; kỳ thi không có bài làm thì nói lý do. */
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
            return row.status === 'CANCELLED' ? 'Kỳ thi bị hủy' : 'Không làm bài';
    }
}

const columns: ColumnsType<MySession> = [
    {
        title: 'Kỳ thi',
        key: 'title',
        render: (_, row) => <span className={styles.historyTitle}>{row.title}</span>,
    },
    {
        title: 'Kết thúc lúc',
        key: 'submittedAt',
        width: 170,
        render: (_, row) => (row.submittedAt === null ? '—' : formatDateTime(row.submittedAt)),
    },
    {
        title: 'Trạng thái',
        key: 'status',
        width: 150,
        render: (_, row) => statusText(row),
    },
    {
        title: 'Câu đúng',
        key: 'correctCount',
        width: 100,
        align: 'right',
        render: (_, row) => row.correctCount ?? '—',
    },
    {
        title: 'Điểm',
        key: 'score',
        width: 160,
        align: 'right',
        render: (_, row) => {
            if (row.score !== null) {
                return <span><strong>{formatScore(row.score)}</strong> / {row.maxScore}</span>;
            }
            return row.attemptId === null ? '—' : <span className={styles.muted}>Chưa công bố</span>;
        },
    },
    {
        title: 'Bài làm',
        key: 'action',
        width: 120,
        render: (_, row) => row.attemptId !== null && (
            <Link to={`/student/attempts/${row.attemptId}`}>Xem bài làm</Link>
        ),
    },
];

/** Tab "Lịch sử điểm": bài đã làm xong, cùng kỳ thi đã đóng hay bị hủy mà học sinh không làm bài. */
export function HistoryTable() {
    const [page, setPage] = useState(0);
    const sessions = useQuery({
        queryKey: ['my-sessions', 'PAST', page],
        queryFn: () => listMySessions('PAST', page),
        placeholderData: keepPreviousData,
    });
    const data = sessions.data;

    return (
        <>
            {sessions.isError && (
                <Alert
                    type="error"
                    showIcon
                    title={sessions.error.message}
                    action={<Button onClick={() => void sessions.refetch()}>Thử lại</Button>}
                />
            )}
            {sessions.isPending && <Skeleton active paragraph={{ rows: 4 }} />}
            {data !== undefined && (
                <Table<MySession>
                    className={styles.historyTable}
                    rowKey="id"
                    columns={columns}
                    dataSource={data.content}
                    loading={sessions.isFetching && sessions.isPlaceholderData}
                    scroll={{ x: 820 }}
                    locale={{ emptyText: <Empty description="Chưa có bài nào làm xong." /> }}
                    pagination={{
                        current: data.page + 1,
                        pageSize: PAGE_SIZE,
                        total: data.totalElements,
                        showSizeChanger: false,
                        hideOnSinglePage: true,
                        showTotal: (total) => `${total} kỳ thi`,
                        onChange: (next) => setPage(next - 1),
                    }}
                />
            )}
        </>
    );
}
