import { useState } from 'react';
import { App, Button, Flex, Segmented, Table } from 'antd';
import { UserOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { initials } from '../../shared/initials';
import { cardTableClass, labelCell } from '../../shared/cardTable';
import { EmptyState } from '../../shared/EmptyState';
import { QueryError } from '../../shared/QueryError';
import { TableSkeleton } from '../../shared/Skeletons';
import { formatDateTime } from '../sessions/format';
import {
    approveMembers,
    CLASSROOMS_KEY,
    listMembers,
    MEMBERS_PAGE_SIZE,
    removeMember,
    type ClassMember,
    type Classroom,
    type MemberStatus,
} from './api';
import styles from '../sessions/Sessions.module.css';

/** Học sinh xin vào lúc giáo viên đang mở trang; đủ nhanh để duyệt cả lớp tại chỗ. */
const PENDING_POLL_MS = 10_000;

type Change = { members: ClassMember[]; to: 'ACTIVE' | 'REMOVED' };

/** Tab "Học sinh": người chờ duyệt, người đang trong lớp, và người bị từ chối hoặc đã xóa để cho vào lại khi cần. */
export function ClassroomMembers({ classroom }: { classroom: Classroom }) {
    const { message, modal } = App.useApp();
    const queryClient = useQueryClient();
    const [status, setStatus] = useState<MemberStatus>(
        // Có người chờ thì mở luôn danh sách chờ, để giáo viên không bỏ sót.
        classroom.pendingCount > 0 && !classroom.archived ? 'PENDING' : 'ACTIVE',
    );
    const [page, setPage] = useState(0);

    const members = useQuery({
        queryKey: ['class-members', classroom.id, status, page],
        queryFn: () => listMembers(classroom.id, status, page),
        placeholderData: keepPreviousData,
        refetchInterval: status === 'PENDING' && !classroom.archived ? PENDING_POLL_MS : false,
    });
    const data = members.data;

    const change = useMutation({
        mutationFn: ({ members: changed, to }: Change) => (to === 'ACTIVE'
            ? approveMembers(classroom.id, changed.map((member) => member.studentId))
            : removeMember(classroom.id, changed[0]!.studentId)),
        onSuccess: (_, { members: changed, to }) => {
            // Vừa chuyển hết người của trang cuối: lùi một trang để không đứng ở trang trống.
            if (data?.content.length === changed.length && page > 0) {
                setPage(page - 1);
            }
            message.success(to === 'ACTIVE'
                ? changed.length === 1 ? `Đã cho ${displayName(changed[0]!)} vào lớp` : `Đã cho ${changed.length} học sinh vào lớp`
                : changed[0]!.status === 'PENDING' ? 'Đã từ chối' : 'Đã xóa khỏi lớp');
        },
        onError: (error) => void message.error(error.message),
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: ['class-members', classroom.id] });
            void queryClient.invalidateQueries({ queryKey: ['classroom', classroom.id] });
            void queryClient.invalidateQueries({ queryKey: CLASSROOMS_KEY });
        },
    });

    function confirmRemove(member: ClassMember): void {
        modal.confirm({
            title: `Xóa ${displayName(member)} khỏi lớp?`,
            content: 'Học sinh không tự vào lại lớp bằng mã được và không vào được kỳ thi của lớp nữa. '
                + 'Kỳ thi đã vào và điểm vẫn giữ. Bạn cho vào lại được ở mục "Từ chối, đã xóa".',
            okText: 'Xóa khỏi lớp',
            okButtonProps: { danger: true },
            cancelText: 'Hủy',
            onOk: () => change.mutateAsync({ members: [member], to: 'REMOVED' }).catch(() => undefined),
        });
    }

    function confirmReject(member: ClassMember): void {
        modal.confirm({
            title: `Từ chối ${displayName(member)}?`,
            content: 'Học sinh không vào lớp và không xin lại bằng mã được. '
                + 'Bạn cho vào lại được ở mục "Từ chối, đã xóa".',
            okText: 'Từ chối',
            okButtonProps: { danger: true },
            cancelText: 'Hủy',
            onOk: () => change.mutateAsync({ members: [member], to: 'REMOVED' }).catch(() => undefined),
        });
    }

    const actionColumn: ColumnsType<ClassMember>[number] = {
        key: 'actions',
        width: 210,
        align: 'right',
        render: (_, member) => (member.status === 'ACTIVE' ? (
            <Button
                type="text"
                danger
                disabled={change.isPending}
                aria-label={`Xóa ${displayName(member)} khỏi lớp`}
                onClick={() => confirmRemove(member)}
            >
                Xóa
            </Button>
        ) : (
            <Flex gap={8} justify="flex-end">
                {member.status === 'PENDING' && (
                    <Button
                        type="text"
                        danger
                        disabled={change.isPending}
                        aria-label={`Từ chối ${displayName(member)}`}
                        onClick={() => confirmReject(member)}
                    >
                        Từ chối
                    </Button>
                )}
                <Button
                    disabled={change.isPending}
                    aria-label={`${member.status === 'PENDING' ? 'Duyệt' : 'Cho vào lại'} ${displayName(member)}`}
                    onClick={() => change.mutate({ members: [member], to: 'ACTIVE' })}
                >
                    {member.status === 'PENDING' ? 'Duyệt' : 'Cho vào lại'}
                </Button>
            </Flex>
        )),
    };
    const timeLabel = status === 'PENDING' ? 'Xin vào lúc' : 'Vào lớp lúc';
    const columns: ColumnsType<ClassMember> = [
        {
            title: 'Học sinh',
            key: 'name',
            render: (_, member) => (
                <div className={styles.person}>
                    <span aria-hidden="true" className={styles.personAvatar}>{initials(displayName(member))}</span>
                    <div className={styles.personText}>
                        <div className={styles.personName}>{displayName(member)}</div>
                        {member.username !== null && <div className={styles.muted}>{member.username}</div>}
                    </div>
                </div>
            ),
        },
        {
            title: timeLabel,
            key: 'joinedAt',
            width: 200,
            ...labelCell(timeLabel),
            render: (_, member) => <span className={styles.muted}>{formatDateTime(member.joinedAt)}</span>,
        },
        ...(classroom.archived ? [] : [actionColumn]),
    ];

    // Chỉ duyệt đúng những người đang hiện: ai vừa xin vào sau đó thì chờ giáo viên xem.
    const canApproveAll = status === 'PENDING' && !classroom.archived && !members.isPlaceholderData
        && data !== undefined && data.content.length > 1;

    return (
        <Flex vertical gap={16} component="section" aria-label="Học sinh trong lớp">
            <Flex wrap gap={12} align="center" justify="space-between">
                <Segmented<MemberStatus>
                    className={styles.filter}
                    aria-label="Lọc học sinh"
                    options={[
                        { value: 'ACTIVE', label: `Trong lớp (${classroom.memberCount})` },
                        { value: 'PENDING', label: `Chờ duyệt (${classroom.pendingCount})` },
                        { value: 'REMOVED', label: 'Từ chối, đã xóa' },
                    ]}
                    value={status}
                    onChange={(next) => {
                        setStatus(next);
                        setPage(0);
                    }}
                />
                {canApproveAll && (
                    <Button
                        type="primary"
                        loading={change.isPending}
                        onClick={() => change.mutate({ members: data.content, to: 'ACTIVE' })}
                    >
                        {data.totalPages > 1 ? `Duyệt ${data.content.length} học sinh trang này` : `Duyệt tất cả (${data.content.length})`}
                    </Button>
                )}
            </Flex>
            {members.isError && <QueryError error={members.error} onRetry={() => void members.refetch()} />}
            {members.isPending && <TableSkeleton />}
            {data !== undefined && (
                <Table<ClassMember>
                    className={`${styles.table} ${cardTableClass}`}
                    rowKey="studentId"
                    columns={columns}
                    dataSource={data.content}
                    loading={members.isFetching && members.isPlaceholderData}
                    scroll={{ x: 560 }}
                    locale={{
                        emptyText: status === 'ACTIVE' ? (
                            <EmptyState
                                compact
                                icon={<UserOutlined />}
                                title="Lớp chưa có học sinh"
                                description={classroom.archived
                                    ? undefined
                                    : 'Gửi mã lớp hoặc link cho học sinh. Các em nhập mã rồi bạn duyệt ở mục "Chờ duyệt".'}
                            />
                        ) : (
                            <EmptyState
                                compact
                                icon={<UserOutlined />}
                                title={status === 'PENDING' ? 'Không có học sinh nào chờ duyệt.' : 'Chưa có ai bị từ chối hoặc bị xóa.'}
                            />
                        ),
                    }}
                    pagination={{
                        current: data.page + 1,
                        pageSize: MEMBERS_PAGE_SIZE,
                        total: data.totalElements,
                        showSizeChanger: false,
                        hideOnSinglePage: true,
                        showTotal: (total) => `${total} học sinh`,
                        onChange: (next) => setPage(next - 1),
                    }}
                />
            )}
        </Flex>
    );
}

function displayName(member: ClassMember): string {
    return member.fullName ?? member.username ?? `Học sinh #${member.studentId}`;
}
