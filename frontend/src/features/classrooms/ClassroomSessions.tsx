import { useState } from 'react';
import { Button, Skeleton, Table } from 'antd';
import { CalendarOutlined, PlusOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { cardTableClass, labelCell } from '../../shared/cardTable';
import { EmptyState } from '../../shared/EmptyState';
import { QueryError } from '../../shared/QueryError';
import { listSessions, PAGE_SIZE, type Session } from '../sessions/api';
import { formatTimeRange } from '../sessions/format';
import { SessionStatusTag } from '../sessions/SessionStatusTag';
import styles from '../sessions/Sessions.module.css';

type Props = {
    classroomId: number;
    /** Mở hộp thoại tạo kỳ thi cho lớp; lớp đã lưu trữ thì bỏ trống. */
    onAssign?: () => void;
};

/**
 * Tab "Kỳ thi" của lớp. Danh sách lấy từ API kỳ thi (`?classroomId=`), không phải API lớp học, vì module lớp học
 * không biết kỳ thi (ADR-0037).
 */
export function ClassroomSessions({ classroomId, onAssign }: Props) {
    const [page, setPage] = useState(0);
    const sessions = useQuery({
        queryKey: ['sessions', 'classroom', classroomId, page],
        queryFn: () => listSessions(page, null, '', classroomId),
        placeholderData: keepPreviousData,
        // Kỳ thi tự mở, tự đóng theo giờ, nên tải lại định kỳ để trạng thái không cũ.
        refetchInterval: 30_000,
    });
    const data = sessions.data;

    const columns: ColumnsType<Session> = [
        {
            title: 'Kỳ thi',
            key: 'title',
            render: (_, session) => (
                <Link to={`/teacher/sessions/${session.id}`} className={styles.title}>{session.title}</Link>
            ),
        },
        {
            title: 'Thời gian',
            key: 'time',
            width: 200,
            ...labelCell('Thời gian'),
            render: (_, session) => {
                const [first, second] = formatTimeRange(session.startAt, session.endAt);
                return (
                    <>
                        <div>{first}</div>
                        <div className={styles.muted}>{second}</div>
                    </>
                );
            },
        },
        {
            // Chỉ đếm học sinh của lớp này; kỳ thi giao nhiều lớp thì mỗi lớp có số riêng.
            title: 'Đã vào thi',
            key: 'progress',
            width: 130,
            ...labelCell('Đã vào thi'),
            render: (_, { classProgress }) => (classProgress === null
                ? <span className={styles.muted}>—</span>
                : (
                    <span className={styles.tabular}>
                        <strong>{classProgress.joined}</strong>/{classProgress.assigned}
                    </span>
                )),
        },
        {
            title: 'Trạng thái',
            key: 'status',
            width: 150,
            ...labelCell('Trạng thái'),
            render: (_, session) => <SessionStatusTag status={session.status} />,
        },
    ];

    return (
        <section aria-label="Kỳ thi của lớp">
            {sessions.isError && <QueryError error={sessions.error} onRetry={() => void sessions.refetch()} />}
            {sessions.isPending && <Skeleton active paragraph={{ rows: 4 }} />}
            {data !== undefined && (
                <Table<Session>
                    className={`${styles.table} ${cardTableClass}`}
                    rowKey="id"
                    columns={columns}
                    dataSource={data.content}
                    loading={sessions.isFetching && sessions.isPlaceholderData}
                    scroll={{ x: 680 }}
                    locale={{
                        emptyText: (
                            <EmptyState
                                compact
                                icon={<CalendarOutlined />}
                                title="Lớp chưa được giao kỳ thi nào"
                                description="Kỳ thi giao cho lớp hiện sẵn ở trang của học sinh, vào thẳng không cần mã."
                                actions={onAssign === undefined ? undefined : (
                                    <Button icon={<PlusOutlined />} onClick={onAssign}>Giao kỳ thi</Button>
                                )}
                            />
                        ),
                    }}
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
        </section>
    );
}
