import { useEffect, useState } from 'react';
import { App, Button, Flex, Input, Segmented, Skeleton, Table, Tooltip } from 'antd';
import { CalendarOutlined, CheckOutlined, CopyOutlined, FilterOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { cardTableClass, labelCell } from '../../shared/cardTable';
import { EmptyState } from '../../shared/EmptyState';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { useCreateFromUrl } from '../../shared/useCreateFromUrl';
import { useDebouncedValue } from '../../shared/useDebouncedValue';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { GettingStarted, useIsNewTeacher } from '../onboarding/GettingStarted';
import { listSessions, PAGE_SIZE, type Session, type SessionStatus } from './api';
import { CreateSessionDialog } from './CreateSessionDialog';
import { formatTimeRange, SESSION_STATUS_LABEL } from './format';
import styles from './Sessions.module.css';
import { SessionRowActions } from './SessionRowActions';
import { SessionStatusTag } from './SessionStatusTag';

type Filter = SessionStatus | 'ALL';

const FILTERS: { value: Filter; label: string }[] = [
    { value: 'ALL', label: 'Tất cả' },
    ...(['SCHEDULED', 'OPEN', 'CLOSED', 'CANCELLED'] as const).map((s) => ({ value: s, label: SESSION_STATUS_LABEL[s] })),
];

export function SessionListPage() {
    useDocumentTitle('Kỳ thi');
    const { message } = App.useApp();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const [filter, setFilter] = useState<Filter>('ALL');
    const [keyword, setKeyword] = useState('');
    const search = useDebouncedValue(keyword.trim(), 300);
    const [page, setPage] = useState(0);
    const [creating, setCreating] = useState(false);
    const [copiedId, setCopiedId] = useState<number | null>(null);
    const newTeacher = useIsNewTeacher();
    useCreateFromUrl(true, () => setCreating(true));

    const sessions = useQuery({
        queryKey: ['sessions', page, filter, search],
        queryFn: () => listSessions(page, filter === 'ALL' ? null : filter, search),
        placeholderData: keepPreviousData,
        // Kỳ thi tự mở, tự đóng theo giờ, nên tải lại định kỳ để trạng thái không cũ.
        refetchInterval: 30_000,
    });

    useEffect(() => setPage(0), [filter, search]);

    function copyCode(session: Session): void {
        if (navigator.clipboard === undefined) {
            return;
        }
        void navigator.clipboard.writeText(session.accessCode).then(() => {
            setCopiedId(session.id);
            message.success(`Đã sao chép mã ${session.accessCode}`);
            window.setTimeout(() => setCopiedId((id) => (id === session.id ? null : id)), 2000);
        });
    }

    const data = sessions.data;
    const columns: ColumnsType<Session> = [
        {
            title: 'Kỳ thi',
            key: 'title',
            render: (_, session) => (
                <>
                    <Link to={`/teacher/sessions/${session.id}`} className={styles.title}>{session.title}</Link>
                    {session.accessMode === 'CLASS' && (
                        <div className={styles.muted}>Giao cho {session.classrooms.map((c) => c.name).join(', ')}</div>
                    )}
                    {session.examUsable === false && (
                        <div className={styles.warning}>Đề không còn dùng được: tới giờ kỳ thi sẽ bị hủy.</div>
                    )}
                </>
            ),
        },
        {
            title: 'Mã tham gia',
            key: 'accessCode',
            width: 160,
            ...labelCell('Mã tham gia'),
            render: (_, session) => {
                const isCopied = copiedId === session.id;
                return (
                    <>
                        <div className={styles.codeRow}>
                            <span className={styles.codePill}>{session.accessCode}</span>
                            <Tooltip title={isCopied ? 'Đã sao chép' : 'Sao chép mã'}>
                                <Button
                                    type="text"
                                    size="small"
                                    icon={isCopied ? <CheckOutlined /> : <CopyOutlined />}
                                    className={isCopied ? styles.copiedIcon : styles.copyIcon}
                                    aria-label={`Sao chép mã ${session.accessCode}`}
                                    onClick={() => copyCode(session)}
                                />
                            </Tooltip>
                        </div>
                        {!session.joinOpen && (session.status === 'SCHEDULED' || session.status === 'OPEN') && (
                            <div className={styles.muted}>Đã khóa tham gia</div>
                        )}
                    </>
                );
            },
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
            // Số bài đã nộp trên số học sinh đã vào thi, kèm thanh tiến độ; tiêu đề ngắn để không xuống dòng.
            title: 'Đã nộp',
            key: 'progress',
            width: 120,
            ...labelCell('Đã nộp'),
            render: (_, session) => (session.participantCount === 0
                ? (
                    <span className={styles.muted}>
                        {session.status === 'CLOSED' || session.status === 'CANCELLED' ? 'Không ai thi' : 'Chưa có ai'}
                    </span>
                )
                : <SubmitProgress finished={session.finishedCount} joined={session.participantCount} />),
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
        {
            key: 'actions',
            width: 56,
            align: 'right',
            render: (_, session) => <SessionRowActions session={session} />,
        },
    ];

    return (
        <Flex vertical gap={20}>
            <PageHeader
                title="Kỳ thi"
                subtitle={data !== undefined ? `${data.totalElements} kỳ thi` : undefined}
                extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>Tạo kỳ thi</Button>}
            />

            {newTeacher && <GettingStarted />}

            {/* Giáo viên mới chưa có kỳ thi nào: màn bắt đầu đã nói bước tiếp theo, không cần thêm bảng trống. */}
            {!(newTeacher && filter === 'ALL' && search === '' && data?.totalElements === 0) && (
                <>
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
                    </div>

                    {sessions.isError && <QueryError error={sessions.error} onRetry={() => void sessions.refetch()} />}

                    {sessions.isPending && <Skeleton active paragraph={{ rows: 6 }} />}

                    {data !== undefined && (
                        <Table<Session>
                            className={`${styles.table} ${cardTableClass}`}
                            rowKey="id"
                            columns={columns}
                            dataSource={data.content}
                            loading={sessions.isFetching && sessions.isPlaceholderData}
                            scroll={{ x: 858 }}
                            locale={{
                                emptyText: (
                                    filter === 'ALL' && search === '' ? (
                                        <EmptyState
                                            icon={<CalendarOutlined />}
                                            title="Chưa có kỳ thi nào"
                                            description="Tạo kỳ thi từ một đề có sẵn, đặt giờ mở và giờ đóng; hệ thống sinh mã để học sinh tham gia."
                                            actions={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>Tạo kỳ thi</Button>}
                                        />
                                    ) : (
                                        <EmptyState
                                            compact
                                            icon={<FilterOutlined />}
                                            title={search === ''
                                                ? 'Không có kỳ thi nào ở trạng thái này.'
                                                : `Không có kỳ thi nào khớp "${search}".`}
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
                </>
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

/** "3/5" cùng thanh tiến độ; nộp đủ thì thanh xanh. */
function SubmitProgress({ finished, joined }: { finished: number; joined: number }) {
    const percent = Math.round((finished / joined) * 100);
    return (
        <span className={styles.progress} title={`${finished} bài đã nộp trên ${joined} học sinh đã vào thi`}>
            <span className={styles.progressText}>
                <strong>{finished}</strong>/{joined}
            </span>
            <span className={styles.progressTrack} aria-hidden="true">
                <span
                    className={finished >= joined ? styles.progressFillDone : styles.progressFill}
                    style={{ width: `${percent}%` }}
                />
            </span>
        </span>
    );
}
