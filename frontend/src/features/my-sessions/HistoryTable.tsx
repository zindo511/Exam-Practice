import { Alert, Button, Empty, Flex, Skeleton, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useLocation, useSearchParams } from 'react-router';
import { formatDateTime, formatScore } from '../sessions/format';
import { listMySessions, PAGE_SIZE, type MySession } from './api';
import styles from './MySessions.module.css';
import { canRetake, pageFromParam, retakeLabel, type BackState } from './nextStep';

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

/** @param back đường dẫn trang lịch sử đang xem, gửi kèm link bài làm để nút quay lại về đúng trang này */
function historyColumns(back: string): ColumnsType<MySession> {
    return [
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
                    return (
                        <span>
                            <strong>{formatScore(row.score)}</strong> / {row.maxScore}
                            {/* Làm nhiều lần thì điểm là lần cao nhất (ADR-0026). */}
                            {row.attemptCount > 1 && <div className={styles.muted}>Cao nhất trong {row.attemptCount} lần</div>}
                        </span>
                    );
                }
                return row.attemptId === null ? '—' : <span className={styles.muted}>Chưa công bố</span>;
            },
        },
        {
            title: 'Bài làm',
            key: 'action',
            width: 150,
            render: (_, row) => row.attemptId !== null && (
                <Flex vertical gap={4}>
                    <Link to={`/student/attempts/${row.attemptId}`} state={{ back } satisfies BackState}>Xem bài làm</Link>
                    {canRetake(row) && <Link to={`/student/sessions/${row.id}`}>{retakeLabel(row)}</Link>}
                </Flex>
            ),
        },
    ];
}

/**
 * Lịch sử điểm ít khi đổi: nộp bài thì màn làm bài đã tự làm mới; còn lại chỉ đổi khi giáo viên công bố điểm hay
 * chấm lại. Nên coi là còn mới trong một phút, và không tải lại mỗi lần cửa sổ được focus.
 */
export const HISTORY_STALE_MS = 60_000;

/**
 * Tab "Lịch sử điểm": bài đã làm xong, cùng kỳ thi đã đóng hay bị hủy mà học sinh không làm bài. Số trang nằm
 * trên URL (`?page=`, đếm từ 1), để mở bài làm rồi quay lại vẫn đúng trang.
 */
export function HistoryTable() {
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
        queryKey: ['my-sessions', 'PAST', page],
        queryFn: () => listMySessions('PAST', page),
        placeholderData: keepPreviousData,
        staleTime: HISTORY_STALE_MS,
        refetchOnWindowFocus: false,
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
                    columns={historyColumns(location.pathname + location.search)}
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
