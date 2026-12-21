import { useState } from 'react';
import { App, Button, Flex, Segmented, Skeleton, Table, Tooltip } from 'antd';
import { CheckOutlined, CopyOutlined, PlusOutlined, TeamOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { cardTableClass, labelCell } from '../../shared/cardTable';
import { EmptyState } from '../../shared/EmptyState';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { formatDateTime } from '../sessions/format';
import { CLASSROOMS_KEY, listClassrooms, unarchiveClassroom, type Classroom } from './api';
import { ClassroomNameDialog } from './ClassroomNameDialog';
import styles from '../sessions/Sessions.module.css';

type View = 'ACTIVE' | 'ARCHIVED';

export function ClassroomListPage() {
    useDocumentTitle('Lớp học');
    const { message } = App.useApp();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const [view, setView] = useState<View>('ACTIVE');
    const [creating, setCreating] = useState(false);
    const [copiedId, setCopiedId] = useState<number | null>(null);
    const archived = view === 'ARCHIVED';

    const classrooms = useQuery({
        queryKey: [...CLASSROOMS_KEY, archived],
        queryFn: () => listClassrooms(archived),
    });
    const data = classrooms.data;

    const unarchive = useMutation({
        mutationFn: (classroom: Classroom) => unarchiveClassroom(classroom.id),
        onSuccess: (updated) => {
            queryClient.setQueryData(['classroom', updated.id], updated);
            message.success(`Đã khôi phục lớp ${updated.name}`);
        },
        onError: (error) => void message.error(error.message),
        onSettled: () => void queryClient.invalidateQueries({ queryKey: CLASSROOMS_KEY }),
    });

    async function copyCode(classroom: Classroom): Promise<void> {
        try {
            await navigator.clipboard.writeText(classroom.joinCode);
            setCopiedId(classroom.id);
            message.success(`Đã sao chép mã ${classroom.joinCode}`);
            window.setTimeout(() => setCopiedId((id) => (id === classroom.id ? null : id)), 2000);
        } catch {
            message.error(`Không sao chép được, hãy chép tay: ${classroom.joinCode}`);
        }
    }

    const restoreColumn: ColumnsType<Classroom>[number] = {
        key: 'actions',
        width: 140,
        align: 'right',
        render: (_, classroom) => (
            <Button
                disabled={unarchive.isPending}
                aria-label={`Khôi phục lớp ${classroom.name}`}
                onClick={() => unarchive.mutate(classroom)}
            >
                Khôi phục
            </Button>
        ),
    };
    const codeColumn: ColumnsType<Classroom>[number] = {
        title: 'Mã lớp',
        key: 'joinCode',
        width: 190,
        ...labelCell('Mã lớp'),
        render: (_, classroom) => {
            const isCopied = copiedId === classroom.id;
            return (
                <>
                    <div className={styles.codeRow}>
                        <span className={styles.codePill}>{classroom.joinCode}</span>
                        <Tooltip title={isCopied ? 'Đã sao chép' : 'Sao chép mã'}>
                            <Button
                                type="text"
                                size="small"
                                icon={isCopied ? <CheckOutlined /> : <CopyOutlined />}
                                className={isCopied ? styles.copiedIcon : styles.copyIcon}
                                aria-label={`Sao chép mã lớp ${classroom.name}`}
                                onClick={() => void copyCode(classroom)}
                            />
                        </Tooltip>
                    </div>
                    {!classroom.joinOpen && <div className={styles.muted}>Đã khóa vào lớp</div>}
                </>
            );
        },
    };
    const columns: ColumnsType<Classroom> = [
        {
            title: 'Lớp',
            key: 'name',
            render: (_, classroom) => (
                <Link to={`/teacher/classrooms/${classroom.id}`} className={styles.title}>{classroom.name}</Link>
            ),
        },
        {
            title: 'Học sinh',
            key: 'memberCount',
            width: 150,
            ...labelCell('Học sinh'),
            render: (_, classroom) => (
                <Flex vertical gap={2} align="flex-start">
                    <span className={styles.tabular}>{classroom.memberCount}</span>
                    {!archived && classroom.pendingCount > 0 && (
                        <span className={styles.warning}>{classroom.pendingCount} chờ duyệt</span>
                    )}
                </Flex>
            ),
        },
        // Lớp đã lưu trữ không nhận học sinh nữa, nên không hiện mã.
        ...(archived ? [] : [codeColumn]),
        {
            title: 'Ngày tạo',
            key: 'createdAt',
            width: 190,
            ...labelCell('Ngày tạo'),
            render: (_, classroom) => <span className={styles.muted}>{formatDateTime(classroom.createdAt)}</span>,
        },
        ...(archived ? [restoreColumn] : []),
    ];

    const createButton = (
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>Tạo lớp</Button>
    );

    return (
        <Flex vertical gap={20}>
            <PageHeader
                title="Lớp học"
                subtitle={data === undefined ? undefined : `${data.length} lớp${archived ? ' đã lưu trữ' : ''}`}
                extra={createButton}
            />
            <div>
                <Segmented<View>
                    aria-label="Lọc lớp"
                    options={[{ value: 'ACTIVE', label: 'Đang dùng' }, { value: 'ARCHIVED', label: 'Đã lưu trữ' }]}
                    value={view}
                    onChange={setView}
                />
            </div>

            {classrooms.isError && <QueryError error={classrooms.error} onRetry={() => void classrooms.refetch()} />}
            {classrooms.isPending && <Skeleton active paragraph={{ rows: 5 }} />}
            {data !== undefined && (
                <Table<Classroom>
                    className={`${styles.table} ${cardTableClass}`}
                    rowKey="id"
                    columns={columns}
                    dataSource={data}
                    pagination={false}
                    scroll={{ x: 640 }}
                    locale={{
                        emptyText: archived
                            ? <EmptyState compact icon={<TeamOutlined />} title="Chưa có lớp nào được lưu trữ." />
                            : (
                                <EmptyState
                                    icon={<TeamOutlined />}
                                    title="Chưa có lớp nào"
                                    description="Tạo lớp rồi gửi mã lớp cho học sinh, sau đó duyệt các em vào lớp. Giao kỳ thi cho lớp thì học sinh vào thẳng, không cần mã tham gia."
                                    actions={createButton}
                                />
                            ),
                    }}
                />
            )}

            {creating && (
                <ClassroomNameDialog
                    onClose={() => setCreating(false)}
                    onDone={(classroom) => {
                        void queryClient.invalidateQueries({ queryKey: CLASSROOMS_KEY });
                        queryClient.setQueryData(['classroom', classroom.id], classroom);
                        navigate(`/teacher/classrooms/${classroom.id}`);
                    }}
                />
            )}
        </Flex>
    );
}
