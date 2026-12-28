import { useEffect, useState } from 'react';
import { Flex, Input, Segmented, Select, Table } from 'antd';
import { FilterOutlined, SearchOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { cardTableClass, labelCell } from '../../shared/cardTable';
import { EmptyState } from '../../shared/EmptyState';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { TableSkeleton } from '../../shared/Skeletons';
import { StatusTag } from '../../shared/StatusTag';
import { useDebouncedValue } from '../../shared/useDebouncedValue';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { useAuth } from '../auth/AuthContext';
import type { AccountStatus, Role } from '../auth/api';
import { formatDateTime } from '../sessions/format';
import { listUsers, PAGE_SIZE, type AdminUser } from './api';
import styles from './Admin.module.css';
import { ACCOUNT_STATUS_LABEL, ACCOUNT_STATUS_TONE, ROLE_LABEL } from './format';
import { UserRowActions } from './UserRowActions';

type StatusFilter = AccountStatus | 'ALL';
type RoleFilter = Role | 'ALL';

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
    { value: 'ALL', label: 'Tất cả' },
    ...(['PENDING', 'ACTIVE', 'LOCKED'] as const).map((s) => ({ value: s, label: ACCOUNT_STATUS_LABEL[s] })),
];

const ROLE_FILTERS: { value: RoleFilter; label: string }[] = [
    { value: 'ALL', label: 'Mọi vai trò' },
    ...(['STUDENT', 'TEACHER', 'ADMIN'] as const).map((r) => ({ value: r, label: ROLE_LABEL[r] })),
];

function parseStatus(value: string | null): StatusFilter {
    return value === 'PENDING' || value === 'ACTIVE' || value === 'LOCKED' ? value : 'ALL';
}

function parseRole(value: string | null): RoleFilter {
    return value === 'STUDENT' || value === 'TEACHER' || value === 'ADMIN' ? value : 'ALL';
}

/** Danh sách mọi tài khoản. `?status=` và `?role=` mở sẵn bộ lọc (từ trang Tổng quan). */
export function AdminUsersPage() {
    useDocumentTitle('Người dùng');
    const { user: me } = useAuth();
    const [searchParams] = useSearchParams();
    const [status, setStatus] = useState<StatusFilter>(() => parseStatus(searchParams.get('status')));
    const [role, setRole] = useState<RoleFilter>(() => parseRole(searchParams.get('role')));
    const [keyword, setKeyword] = useState('');
    const search = useDebouncedValue(keyword.trim(), 300);
    const [page, setPage] = useState(0);

    const users = useQuery({
        queryKey: ['admin', 'users', page, status, role, search],
        queryFn: () => listUsers(page, {
            role: role === 'ALL' ? null : role,
            status: status === 'ALL' ? null : status,
            keyword: search,
        }),
        placeholderData: keepPreviousData,
    });

    useEffect(() => setPage(0), [status, role, search]);

    const data = users.data;
    const columns: ColumnsType<AdminUser> = [
        {
            title: 'Người dùng',
            key: 'name',
            render: (_, user) => (
                <>
                    <div className={styles.name}>{user.fullName}{user.id === me?.id && ' (bạn)'}</div>
                    <div className={styles.muted}>{user.username}</div>
                    {user.email !== null && <div className={styles.muted}>{user.email}</div>}
                </>
            ),
        },
        {
            title: 'Vai trò',
            key: 'role',
            width: 150,
            ...labelCell('Vai trò'),
            render: (_, user) => ROLE_LABEL[user.role],
        },
        {
            title: 'Trạng thái',
            key: 'status',
            width: 140,
            ...labelCell('Trạng thái'),
            render: (_, user) => <StatusTag tone={ACCOUNT_STATUS_TONE[user.status]}>{ACCOUNT_STATUS_LABEL[user.status]}</StatusTag>,
        },
        {
            title: 'Ngày tạo',
            key: 'createdAt',
            width: 180,
            ...labelCell('Ngày tạo'),
            render: (_, user) => formatDateTime(user.createdAt),
        },
        {
            key: 'actions',
            width: 56,
            align: 'right',
            // Không tự khóa chính mình (máy chủ cũng chặn: CANNOT_MODIFY_SELF).
            render: (_, user) => (user.id === me?.id ? null : <UserRowActions user={user} />),
        },
    ];

    return (
        <Flex vertical gap={20}>
            <PageHeader
                title="Người dùng"
                subtitle={data !== undefined ? `${data.totalElements} tài khoản` : undefined}
            />

            <div className={styles.toolbar}>
                <Input
                    className={styles.search}
                    allowClear
                    aria-label="Tìm theo tên đăng nhập hoặc họ tên"
                    prefix={<SearchOutlined aria-hidden="true" className={styles.searchIcon} />}
                    placeholder="Tìm theo tên đăng nhập hoặc họ tên..."
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                />
                <Select<RoleFilter>
                    className={styles.select}
                    aria-label="Lọc theo vai trò"
                    options={ROLE_FILTERS}
                    value={role}
                    onChange={setRole}
                />
                <Segmented<StatusFilter>
                    className={styles.filter}
                    aria-label="Lọc theo trạng thái"
                    options={STATUS_FILTERS}
                    value={status}
                    onChange={setStatus}
                />
            </div>

            {users.isError && <QueryError error={users.error} onRetry={() => void users.refetch()} />}

            {users.isPending && <TableSkeleton />}

            {data !== undefined && (
                <Table<AdminUser>
                    className={`${styles.table} ${cardTableClass}`}
                    rowKey="id"
                    columns={columns}
                    dataSource={data.content}
                    loading={users.isFetching && users.isPlaceholderData}
                    scroll={{ x: 720 }}
                    locale={{
                        emptyText: <EmptyState compact icon={<FilterOutlined />} title="Không có tài khoản nào khớp bộ lọc." />,
                    }}
                    pagination={{
                        current: data.page + 1,
                        pageSize: PAGE_SIZE,
                        total: data.totalElements,
                        showSizeChanger: false,
                        hideOnSinglePage: true,
                        showTotal: (total) => `${total} tài khoản`,
                        onChange: (next) => setPage(next - 1),
                    }}
                />
            )}
        </Flex>
    );
}
