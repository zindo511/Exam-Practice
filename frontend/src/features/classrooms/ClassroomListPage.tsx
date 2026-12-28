import { useState } from 'react';
import { App, Button, Flex, Segmented, Tooltip } from 'antd';
import { CheckOutlined, CopyOutlined, PlusOutlined, TeamOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { ClassCard, ClassGrid } from '../../shared/ClassCover';
import { EmptyState } from '../../shared/EmptyState';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { ClassGridSkeleton } from '../../shared/Skeletons';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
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
            {classrooms.isPending && <ClassGridSkeleton />}
            {data !== undefined && data.length === 0 && (
                <div className={styles.emptyCard}>
                    {archived
                        ? <EmptyState compact icon={<TeamOutlined />} title="Chưa có lớp nào được lưu trữ." />
                        : (
                            <EmptyState
                                icon={<TeamOutlined />}
                                title="Chưa có lớp nào"
                                description="Tạo lớp rồi gửi mã lớp cho học sinh, sau đó duyệt các em vào lớp. Giao kỳ thi cho lớp thì học sinh vào thẳng, không cần mã tham gia."
                                actions={createButton}
                            />
                        )}
                </div>
            )}
            {data !== undefined && data.length > 0 && (
                <ClassGrid>
                    {data.map((classroom) => (
                        <ClassCard
                            key={classroom.id}
                            id={classroom.id}
                            name={classroom.name}
                            detail={(
                                <Flex wrap gap="0 12px">
                                    <span>{classroom.memberCount} học sinh</span>
                                    {!archived && classroom.pendingCount > 0 && (
                                        <span className={styles.pendingText}>{classroom.pendingCount} chờ duyệt</span>
                                    )}
                                </Flex>
                            )}
                            to={`/teacher/classrooms/${classroom.id}`}
                            muted={archived}
                        >
                            {archived ? (
                                <>
                                    <span className={styles.muted}>Đã lưu trữ</span>
                                    <Button
                                        disabled={unarchive.isPending}
                                        aria-label={`Khôi phục lớp ${classroom.name}`}
                                        onClick={() => unarchive.mutate(classroom)}
                                    >
                                        Khôi phục
                                    </Button>
                                </>
                            ) : (
                                <>
                                    <span className={styles.muted}>{classroom.joinOpen ? 'Mã lớp' : 'Đã khóa vào lớp'}</span>
                                    <span className={styles.codeRow}>
                                        <span className={styles.codePill}>{classroom.joinCode}</span>
                                        <Tooltip title={copiedId === classroom.id ? 'Đã sao chép' : 'Sao chép mã'}>
                                            <Button
                                                type="text"
                                                size="small"
                                                icon={copiedId === classroom.id ? <CheckOutlined /> : <CopyOutlined />}
                                                className={copiedId === classroom.id ? styles.copiedIcon : styles.copyIcon}
                                                aria-label={`Sao chép mã lớp ${classroom.name}`}
                                                onClick={() => void copyCode(classroom)}
                                            />
                                        </Tooltip>
                                    </span>
                                </>
                            )}
                        </ClassCard>
                    ))}
                </ClassGrid>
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
