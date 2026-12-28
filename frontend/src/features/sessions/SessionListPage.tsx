import { useEffect, useState } from 'react';
import { Button, Flex, Input, Segmented } from 'antd';
import { CalendarOutlined, FilterOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { EmptyState } from '../../shared/EmptyState';
import { lazyDialog } from '../../shared/lazyDialog';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { CardListSkeleton } from '../../shared/Skeletons';
import { useCreateFromUrl } from '../../shared/useCreateFromUrl';
import { useDebouncedValue } from '../../shared/useDebouncedValue';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { GettingStarted, useIsNewTeacher } from '../onboarding/GettingStarted';
import { listSessions, type SessionStatus } from './api';
import { SESSION_STATUS_LABEL } from './format';
import { SessionCards } from './SessionCards';
import styles from './Sessions.module.css';

const CreateSessionDialog = lazyDialog(() => import('./CreateSessionDialog').then((m) => m.CreateSessionDialog));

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
    const [keyword, setKeyword] = useState('');
    const search = useDebouncedValue(keyword.trim(), 300);
    const [page, setPage] = useState(0);
    const [creating, setCreating] = useState(false);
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

    const data = sessions.data;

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

                    {sessions.isPending && <CardListSkeleton />}

                    {data !== undefined && data.content.length === 0 && (
                        <div className={styles.emptyCard}>
                            {filter === 'ALL' && search === '' ? (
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
                            )}
                        </div>
                    )}
                    {data !== undefined && data.content.length > 0 && (
                        <SessionCards data={data} loading={sessions.isPlaceholderData} onPageChange={setPage} />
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
