import { useState } from 'react';
import { App, Button, Dropdown, Flex, Tabs } from 'antd';
import { EllipsisOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { ApiError } from '../../shared/http';
import { classTitleName } from '../../shared/ClassCover';
import { lazyDialog } from '../../shared/lazyDialog';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { PageSkeleton } from '../../shared/Skeletons';
import { StatusTag } from '../../shared/StatusTag';
import { StatusView } from '../../shared/StatusView';
import { MovingTitle } from '../../shared/transitions';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import {
    archiveClassroom,
    changeClassroomCode,
    CLASSROOMS_KEY,
    getClassroom,
    setClassroomJoinOpen,
    unarchiveClassroom,
    type Classroom,
} from './api';
import { ClassroomMembers } from './ClassroomMembers';
import { ClassroomNameDialog } from './ClassroomNameDialog';
import { ClassroomSessions } from './ClassroomSessions';
import { JoinCodePanel } from './JoinCodePanel';
import styles from '../sessions/Sessions.module.css';

const CreateSessionDialog = lazyDialog(
    () => import('../sessions/CreateSessionDialog').then((m) => m.CreateSessionDialog),
);

const SESSIONS_TAB = 'sessions';

/** Để số học sinh chờ duyệt tự tăng khi các em nhập mã. */
const POLL_MS = 10_000;

export function ClassroomDetailPage() {
    const id = Number(useParams().classroomId);
    const queryClient = useQueryClient();
    const classroom = useQuery({
        queryKey: ['classroom', id],
        queryFn: () => getClassroom(id),
        enabled: Number.isInteger(id),
        // Vào từ danh sách lớp thì hiện ngay dữ liệu đã có, trong lúc tải bản mới.
        placeholderData: () => queryClient.getQueriesData<Classroom[]>({ queryKey: CLASSROOMS_KEY })
            .flatMap(([, list]) => list ?? []).find((item) => item.id === id),
        refetchInterval: (query) => (query.state.data?.archived === false ? POLL_MS : false),
    });

    const notFound = !Number.isInteger(id)
        || (classroom.error instanceof ApiError && classroom.error.code === 'CLASSROOM_NOT_FOUND');
    if (notFound) {
        return (
            <StatusView
                centered={false}
                status="404"
                title="Không tìm thấy lớp học"
                subTitle="Lớp không tồn tại hoặc thuộc giáo viên khác."
                actionLabel="Về danh sách lớp"
                to="/teacher/classrooms"
            />
        );
    }
    if (classroom.data === undefined) {
        if (classroom.isError) {
            return <QueryError error={classroom.error} onRetry={() => void classroom.refetch()} />;
        }
        return <PageSkeleton />;
    }
    return <ClassroomDetail classroom={classroom.data} />;
}

function ClassroomDetail({ classroom }: { classroom: Classroom }) {
    useDocumentTitle(classroom.name);
    const { message, modal } = App.useApp();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    // Tab nằm trên URL để quay lại từ trang kỳ thi về đúng tab.
    const [searchParams, setSearchParams] = useSearchParams();
    const tab = searchParams.get('tab') === SESSIONS_TAB ? SESSIONS_TAB : 'members';
    const [renaming, setRenaming] = useState(false);
    const [assigning, setAssigning] = useState(false);

    function store(updated: Classroom): void {
        queryClient.setQueryData(['classroom', classroom.id], updated);
        void queryClient.invalidateQueries({ queryKey: CLASSROOMS_KEY });
    }

    const action = useMutation({
        mutationFn: ({ run }: { run: () => Promise<Classroom>; successMessage: string }) => run(),
        onSuccess: (updated, { successMessage }) => {
            store(updated);
            message.success(successMessage);
        },
        onError: (error) => {
            message.error(error.message);
            void queryClient.invalidateQueries({ queryKey: ['classroom', classroom.id] });
        },
    });

    const archive = useMutation({
        mutationFn: () => archiveClassroom(classroom.id),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: CLASSROOMS_KEY });
            void queryClient.invalidateQueries({ queryKey: ['classroom', classroom.id] });
            message.success('Đã lưu trữ lớp');
            navigate('/teacher/classrooms');
        },
        onError: (error) => void message.error(error.message),
    });

    function confirmChangeCode(): void {
        modal.confirm({
            title: 'Đổi mã lớp?',
            content: 'Mã và link cũ hết dùng được. Học sinh đã trong lớp hoặc đang chờ duyệt không bị ảnh hưởng.',
            okText: 'Đổi mã',
            cancelText: 'Hủy',
            onOk: () => action
                .mutateAsync({ run: () => changeClassroomCode(classroom.id), successMessage: 'Đã đổi mã lớp' })
                .catch(() => undefined),
        });
    }

    function confirmArchive(): void {
        modal.confirm({
            title: 'Lưu trữ lớp này?',
            content: 'Lớp chỉ còn xem được: học sinh không vào thêm được và bạn không giao thêm kỳ thi mới được. '
                + 'Kỳ thi đã giao vẫn diễn ra. Bạn khôi phục được ở mục "Đã lưu trữ".',
            okText: 'Lưu trữ',
            okButtonProps: { danger: true },
            cancelText: 'Hủy',
            onOk: () => archive.mutateAsync().catch(() => undefined),
        });
    }

    return (
        <Flex vertical gap={24}>
            <PageHeader
                title={<MovingTitle name={classTitleName(classroom.id)}>{classroom.name}</MovingTitle>}
                subtitle={`${classroom.memberCount} học sinh`}
                back={{ to: '/teacher/classrooms', label: 'Tất cả lớp học' }}
                tags={classroom.archived ? <StatusTag tone="neutral" icon={null}>Đã lưu trữ</StatusTag> : undefined}
                extra={classroom.archived ? (
                    <Button
                        type="primary"
                        loading={action.isPending}
                        onClick={() => action.mutate({
                            run: () => unarchiveClassroom(classroom.id),
                            successMessage: 'Đã khôi phục lớp',
                        })}
                    >
                        Khôi phục lớp
                    </Button>
                ) : (
                    <>
                        <Button type="primary" icon={<PlusOutlined />} onClick={() => setAssigning(true)}>
                            Giao kỳ thi
                        </Button>
                        {/* Việc hiếm dùng nằm trong menu, để nút chính và mã lớp nổi bật. */}
                        <Dropdown
                            trigger={['click']}
                            placement="bottomRight"
                            menu={{
                                items: [
                                    { key: 'rename', label: 'Đổi tên lớp', onClick: () => setRenaming(true) },
                                    { key: 'code', label: 'Đổi mã lớp', onClick: confirmChangeCode },
                                    { type: 'divider' },
                                    { key: 'archive', label: 'Lưu trữ lớp', danger: true, onClick: confirmArchive },
                                ],
                            }}
                        >
                            <Button icon={<EllipsisOutlined />} aria-label="Thao tác khác với lớp" />
                        </Dropdown>
                    </>
                )}
            />

            {!classroom.archived && (
                <JoinCodePanel
                    classroom={classroom}
                    pending={action.isPending}
                    onToggleJoin={() => action.mutate({
                        run: () => setClassroomJoinOpen(classroom.id, !classroom.joinOpen),
                        successMessage: classroom.joinOpen ? 'Đã khóa vào lớp' : 'Đã mở lại vào lớp',
                    })}
                />
            )}

            <Tabs
                activeKey={tab}
                onChange={(key) => setSearchParams(key === SESSIONS_TAB ? { tab: key } : {}, { replace: true })}
                items={[
                    {
                        key: 'members',
                        label: classroom.pendingCount > 0 && !classroom.archived
                            ? <>Học sinh <span className={styles.tabCount}>{classroom.pendingCount} chờ duyệt</span></>
                            : 'Học sinh',
                        children: <ClassroomMembers classroom={classroom} />,
                    },
                    {
                        key: SESSIONS_TAB,
                        label: 'Kỳ thi',
                        children: (
                            <ClassroomSessions
                                classroomId={classroom.id}
                                onAssign={classroom.archived ? undefined : () => setAssigning(true)}
                            />
                        ),
                    },
                ]}
            />

            {renaming && (
                <ClassroomNameDialog
                    classroom={classroom}
                    onClose={() => setRenaming(false)}
                    onDone={(updated) => {
                        store(updated);
                        setRenaming(false);
                        message.success('Đã đổi tên lớp');
                    }}
                />
            )}
            {assigning && (
                <CreateSessionDialog
                    classroomId={classroom.id}
                    onClose={() => setAssigning(false)}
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
