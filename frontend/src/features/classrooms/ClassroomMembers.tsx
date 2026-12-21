import { useState } from 'react';
import { App, Button, Flex, Segmented, Skeleton, Table } from 'antd';
import { UserOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cardTableClass, labelCell } from '../../shared/cardTable';
import { EmptyState } from '../../shared/EmptyState';
import { QueryError } from '../../shared/QueryError';
import { formatDateTime } from '../sessions/format';
import {
    CLASSROOMS_KEY,
    listMembers,
    MEMBERS_PAGE_SIZE,
    removeMember,
    restoreMember,
    type ClassMember,
    type Classroom,
    type MemberStatus,
} from './api';
import styles from '../sessions/Sessions.module.css';

/** Tab "Học sinh": người đang trong lớp, và người đã bị xóa để khôi phục khi cần. */
export function ClassroomMembers({ classroom }: { classroom: Classroom }) {
    const { message, modal } = App.useApp();
    const queryClient = useQueryClient();
    const [status, setStatus] = useState<MemberStatus>('ACTIVE');
    const [page, setPage] = useState(0);

    const members = useQuery({
        queryKey: ['class-members', classroom.id, status, page],
        queryFn: () => listMembers(classroom.id, status, page),
        placeholderData: keepPreviousData,
    });
    const data = members.data;

    const change = useMutation({
        mutationFn: (member: ClassMember) => (member.status === 'ACTIVE'
            ? removeMember(classroom.id, member.studentId)
            : restoreMember(classroom.id, member.studentId)),
        onSuccess: (_, member) => {
            // Vừa chuyển người cuối cùng của trang cuối: lùi một trang để không đứng ở trang trống.
            if (data?.content.length === 1 && page > 0) {
                setPage(page - 1);
            }
            message.success(member.status === 'ACTIVE' ? 'Đã xóa khỏi lớp' : 'Đã đưa vào lại lớp');
        },
        onError: (error) => message.error(error.message),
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
                + 'Kỳ thi đã vào và điểm vẫn giữ. Bạn khôi phục được ở mục "Đã xóa".',
            okText: 'Xóa khỏi lớp',
            okButtonProps: { danger: true },
            cancelText: 'Hủy',
            onOk: () => change.mutateAsync(member).catch(() => undefined),
        });
    }

    const actionColumn: ColumnsType<ClassMember>[number] = {
        key: 'actions',
        width: 150,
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
            <Button
                disabled={change.isPending}
                aria-label={`Khôi phục ${displayName(member)}`}
                onClick={() => change.mutate(member)}
            >
                Khôi phục
            </Button>
        )),
    };
    const columns: ColumnsType<ClassMember> = [
        {
            title: 'Học sinh',
            key: 'name',
            render: (_, member) => (
                <>
                    <div>{displayName(member)}</div>
                    {member.username !== null && <div className={styles.muted}>{member.username}</div>}
                </>
            ),
        },
        {
            title: 'Vào lớp lúc',
            key: 'joinedAt',
            width: 200,
            ...labelCell('Vào lớp lúc'),
            render: (_, member) => <span className={styles.muted}>{formatDateTime(member.joinedAt)}</span>,
        },
        ...(classroom.archived ? [] : [actionColumn]),
    ];

    return (
        <Flex vertical gap={16} component="section" aria-label="Học sinh trong lớp">
            <Segmented<MemberStatus>
                className={styles.filter}
                aria-label="Lọc học sinh"
                options={[{ value: 'ACTIVE', label: 'Trong lớp' }, { value: 'REMOVED', label: 'Đã xóa' }]}
                value={status}
                onChange={(next) => {
                    setStatus(next);
                    setPage(0);
                }}
            />
            {members.isError && <QueryError error={members.error} onRetry={() => void members.refetch()} />}
            {members.isPending && <Skeleton active paragraph={{ rows: 4 }} />}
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
                                    : 'Gửi mã lớp hoặc link cho học sinh để các em tự vào lớp.'}
                            />
                        ) : <EmptyState compact icon={<UserOutlined />} title="Chưa có ai bị xóa khỏi lớp." />,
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
