import { useEffect, useState } from 'react';
import { Button, Flex, Segmented, Skeleton, Table, Tag } from 'antd';
import { CalendarOutlined, FilterOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { cardTableClass, labelCell } from '../../shared/cardTable';
import { EmptyState } from '../../shared/EmptyState';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { listSessions, PAGE_SIZE, type Session, type SessionStatus } from './api';
import { CreateSessionDialog } from './CreateSessionDialog';
import { formatTimeRange, SESSION_STATUS_LABEL } from './format';
import styles from './Sessions.module.css';
import { SessionStatusTag } from './SessionStatusTag';

type Filter = SessionStatus | 'ALL';

const FILTERS: { value: Filter; label: string }[] = [
    { value: 'ALL', label: 'Tất cả' },
    ...(['SCHEDULED', 'OPEN', 'CLOSED', 'CANCELLED'] as const).map((s) => ({ value: s, label: SESSION_STATUS_LABEL[s] })),
];

export function SessionListPage() {
    useDocumentTitle('Kỳ thi');
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const [filter, setFilter] = useState<Filter>('ALL');
    const [page, setPage] = useState(0);
    const [creating, setCreating] = useState(false);

    const sessions = useQuery({
        queryKey: ['sessions', page, filter],
        queryFn: () => listSessions(page, filter === 'ALL' ? null : filter),
        placeholderData: keepPreviousData,
        // Kỳ thi tự mở, tự đóng theo giờ, nên tải lại định kỳ để trạng thái không cũ.
        refetchInterval: 30_000,
    });

    useEffect(() => setPage(0), [filter]);

    const data = sessions.data;
    const columns: ColumnsType<Session> = [
        {
            title: 'Kỳ thi',
            key: 'title',
            render: (_, session) => (
                <>
                    <Link to={`/teacher/sessions/${session.id}`} className={styles.title}>{session.title}</Link>
                    {session.examUsable === false && (
                        <div className={styles.warning}>Đề không còn dùng được: tới giờ kỳ thi sẽ bị hủy.</div>
                    )}
                </>
            ),
        },
        {
            title: 'Mã tham gia',
            key: 'accessCode',
            width: 140,
            ...labelCell('Mã tham gia'),
            render: (_, session) => (
                <>
                    <span className={styles.code}>{session.accessCode}</span>
                    {!session.joinOpen && (session.status === 'SCHEDULED' || session.status === 'OPEN') && (
                        <div className={styles.muted}>Đã khóa tham gia</div>
                    )}
                </>
            ),
        },
        {
            title: 'Thời gian',
            key: 'time',
            width: 210,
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
            title: 'Trạng thái',
            key: 'status',
            width: 140,
            ...labelCell('Trạng thái'),
            render: (_, session) => (
                <>
                    <SessionStatusTag status={session.status} />
                    {!session.proctored && <Tag variant="filled">Không giám sát</Tag>}
                </>
            ),
        },
    ];

    return (
        <Flex vertical gap={24}>
            <PageHeader
                title="Kỳ thi"
                extra={<Button type="primary" size="large" onClick={() => setCreating(true)}>Tạo kỳ thi</Button>}
            />

            <Segmented<Filter>
                className={styles.filter}
                aria-label="Lọc theo trạng thái"
                options={FILTERS}
                value={filter}
                onChange={setFilter}
            />

            {sessions.isError && <QueryError error={sessions.error} onRetry={() => void sessions.refetch()} />}

            {sessions.isPending && <Skeleton active paragraph={{ rows: 6 }} />}

            {data !== undefined && (
                <Table<Session>
                    className={`${styles.table} ${cardTableClass}`}
                    rowKey="id"
                    columns={columns}
                    dataSource={data.content}
                    loading={sessions.isFetching && sessions.isPlaceholderData}
                    scroll={{ x: 720 }}
                    locale={{
                        emptyText: (
                            filter === 'ALL' ? (
                                <EmptyState
                                    icon={<CalendarOutlined />}
                                    title="Chưa có kỳ thi nào"
                                    description="Tạo kỳ thi từ một đề có sẵn, đặt giờ mở và giờ đóng; hệ thống sinh mã để học sinh tham gia."
                                    actions={<Button type="primary" onClick={() => setCreating(true)}>Tạo kỳ thi</Button>}
                                />
                            ) : (
                                <EmptyState
                                    compact
                                    icon={<FilterOutlined />}
                                    title="Không có kỳ thi nào ở trạng thái này."
                                />
                            )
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

            {creating && (
                <CreateSessionDialog
                    onClose={() => setCreating(false)}
                    onCreated={(session) => {
                        void queryClient.invalidateQueries({ queryKey: ['sessions'] });
                        queryClient.setQueryData(['session', session.id], session);
                        navigate(`/teacher/sessions/${session.id}`);
                    }}
                />
            )}
        </Flex>
    );
}
