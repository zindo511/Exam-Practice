import { useState } from 'react';
import { Flex, Input, Segmented, Table } from 'antd';
import { CalendarOutlined, FilterOutlined, SearchOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { cardTableClass, labelCell } from '../../shared/cardTable';
import { EmptyState } from '../../shared/EmptyState';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { TableSkeleton } from '../../shared/Skeletons';
import { useDebouncedValue } from '../../shared/useDebouncedValue';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { usePage } from '../../shared/usePage';
import type { SessionStatus } from '../sessions/api';
import { formatTimeRange, SESSION_STATUS_LABEL } from '../sessions/format';
import { SessionStatusTag } from '../sessions/SessionStatusTag';
import { listAllSessions, PAGE_SIZE, type AdminSession } from './api';
import styles from './Admin.module.css';
import { TeacherFilterTag, TeacherLink, type Teacher } from './TeacherFilter';

type Filter = SessionStatus | 'ALL';

const STATUSES = ['SCHEDULED', 'OPEN', 'CLOSED', 'CANCELLED'] as const;

const FILTERS: { value: Filter; label: string }[] = [
    { value: 'ALL', label: 'Tất cả' },
    ...STATUSES.map((s) => ({ value: s, label: SESSION_STATUS_LABEL[s] })),
];

function parseStatus(value: string | null): Filter {
    return STATUSES.find((s) => s === value) ?? 'ALL';
}

/** Kỳ thi của mọi giáo viên, chỉ xem (ADR-0030). `?status=OPEN` mở sẵn bộ lọc (từ trang Tổng quan). */
export function AdminSessionsPage() {
    useDocumentTitle('Kỳ thi');
    const [searchParams] = useSearchParams();
    const [filter, setFilter] = useState<Filter>(() => parseStatus(searchParams.get('status')));
    const [keyword, setKeyword] = useState('');
    const search = useDebouncedValue(keyword.trim(), 300);
    const [teacher, setTeacher] = useState<Teacher | null>(null);
    const [page, setPage] = usePage(filter, teacher?.id ?? null, search);

    const sessions = useQuery({
        queryKey: ['admin', 'sessions', page, filter, teacher?.id ?? null, search],
        queryFn: () => listAllSessions(page, {
            teacherId: teacher?.id ?? null,
            status: filter === 'ALL' ? null : filter,
            keyword: search,
        }),
        placeholderData: keepPreviousData,
        // Kỳ thi tự mở, tự đóng theo giờ, nên tải lại định kỳ để trạng thái không cũ.
        refetchInterval: 30_000,
    });

    const data = sessions.data;
    const columns: ColumnsType<AdminSession> = [
        {
            title: 'Kỳ thi',
            key: 'title',
            render: (_, session) => (
                <>
                    <div className={styles.name}>{session.title}</div>
                    <div className={styles.muted}>Mã <span className={styles.code}>{session.accessCode}</span></div>
                </>
            ),
        },
        {
            title: 'Giáo viên',
            key: 'teacher',
            width: 200,
            ...labelCell('Giáo viên'),
            render: (_, session) => <TeacherLink id={session.teacherId} name={session.teacherName} onPick={setTeacher} />,
        },
        {
            title: 'Thời gian',
            key: 'time',
            width: 196,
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
            title: 'Đã nộp',
            key: 'progress',
            width: 110,
            ...labelCell('Đã nộp'),
            render: (_, session) => <span title="Bài đã nộp / học sinh đã vào thi"><strong>{session.finishedCount}</strong>/{session.participantCount}</span>,
        },
        {
            title: 'Trạng thái',
            key: 'status',
            width: 156,
            ...labelCell('Trạng thái'),
            render: (_, session) => (
                <Flex vertical gap={2} align="flex-start">
                    <SessionStatusTag status={session.status} />
                    {!session.proctored && <span className={styles.muted}>Không giám sát</span>}
                </Flex>
            ),
        },
    ];

    return (
        <Flex vertical gap={20}>
            <PageHeader title="Kỳ thi" subtitle={data !== undefined ? `${data.totalElements} kỳ thi` : undefined} />

            <div className={styles.toolbar}>
                <Input
                    className={styles.search}
                    allowClear
                    aria-label="Tìm kỳ thi theo tên hoặc mã tham gia"
                    prefix={<SearchOutlined aria-hidden="true" className={styles.searchIcon} />}
                    placeholder="Tìm theo tên hoặc mã tham gia..."
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                />
                <Segmented<Filter>
                    className={styles.filter}
                    aria-label="Lọc theo trạng thái"
                    options={FILTERS}
                    value={filter}
                    onChange={setFilter}
                />
                <TeacherFilterTag teacher={teacher} onClear={() => setTeacher(null)} />
            </div>

            {sessions.isError && <QueryError error={sessions.error} onRetry={() => void sessions.refetch()} />}

            {sessions.isPending && <TableSkeleton />}

            {data !== undefined && (
                <Table<AdminSession>
                    className={`${styles.table} ${cardTableClass}`}
                    rowKey="id"
                    columns={columns}
                    dataSource={data.content}
                    loading={sessions.isFetching && sessions.isPlaceholderData}
                    scroll={{ x: 858 }}
                    locale={{
                        emptyText: filter === 'ALL' && search === '' && teacher === null
                            ? <EmptyState compact icon={<CalendarOutlined />} title="Chưa có kỳ thi nào." />
                            : <EmptyState compact icon={<FilterOutlined />} title="Không có kỳ thi nào khớp bộ lọc." />,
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
        </Flex>
    );
}
