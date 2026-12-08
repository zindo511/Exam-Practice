import type { ReactNode } from 'react';
import { Flex, Skeleton } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { getExamDesignStats, getSessionStats, getUserStats } from './api';
import styles from './Admin.module.css';

type Stat = { label: string; value: number; to?: string; highlight?: boolean };

/** Số liệu toàn hệ thống; mỗi ô bấm được thì mở danh sách đã lọc sẵn. */
export function AdminOverviewPage() {
    useDocumentTitle('Tổng quan');
    const users = useQuery({ queryKey: ['admin', 'stats', 'users'], queryFn: getUserStats });
    const exams = useQuery({ queryKey: ['admin', 'stats', 'exams'], queryFn: getExamDesignStats });
    const sessions = useQuery({ queryKey: ['admin', 'stats', 'sessions'], queryFn: getSessionStats, refetchInterval: 30_000 });

    return (
        <Flex vertical gap={24}>
            <PageHeader title="Tổng quan" />

            <StatGroup title="Tài khoản" query={users}>
                {(u) => [
                    { label: 'Chờ duyệt', value: u.pending, to: '/admin/users?status=PENDING', highlight: u.pending > 0 },
                    { label: 'Học sinh', value: u.students, to: '/admin/users?role=STUDENT' },
                    { label: 'Giáo viên', value: u.teachers, to: '/admin/users?role=TEACHER' },
                    { label: 'Quản trị viên', value: u.admins, to: '/admin/users?role=ADMIN' },
                    { label: 'Đã khóa', value: u.locked, to: '/admin/users?status=LOCKED' },
                ]}
            </StatGroup>

            <StatGroup title="Ngân hàng đề" query={exams}>
                {(e) => [
                    { label: 'Đề thi', value: e.exams, to: '/admin/exams' },
                    { label: 'Câu hỏi', value: e.questions },
                ]}
            </StatGroup>

            <StatGroup title="Kỳ thi" query={sessions}>
                {(s) => [
                    { label: 'Đang mở', value: s.open, to: '/admin/sessions?status=OPEN' },
                    { label: 'Sắp diễn ra', value: s.scheduled, to: '/admin/sessions?status=SCHEDULED' },
                    { label: 'Đã kết thúc', value: s.closed, to: '/admin/sessions?status=CLOSED' },
                    { label: 'Đã hủy', value: s.cancelled, to: '/admin/sessions?status=CANCELLED' },
                ]}
            </StatGroup>
        </Flex>
    );
}

type StatQuery<T> = { data: T | undefined; error: Error | null; refetch: () => unknown };

function StatGroup<T>({ title, query, children }: { title: string; query: StatQuery<T>; children: (data: T) => Stat[] }) {
    let body: ReactNode;
    if (query.error !== null) {
        body = <QueryError error={query.error} onRetry={() => void query.refetch()} />;
    } else if (query.data === undefined) {
        body = <Skeleton active paragraph={{ rows: 1 }} title={false} />;
    } else {
        body = (
            <div className={styles.stats}>
                {children(query.data).map((stat) => <StatCard key={stat.label} stat={stat} />)}
            </div>
        );
    }
    return (
        <section className={styles.statGroup}>
            <h2 className={styles.statGroupTitle}>{title}</h2>
            {body}
        </section>
    );
}

function StatCard({ stat }: { stat: Stat }) {
    const className = stat.highlight ? `${styles.stat} ${styles.statHighlight}` : styles.stat;
    const content = (
        <>
            <span className={styles.statValue}>{stat.value.toLocaleString('vi-VN')}</span>
            <span className={styles.statLabel}>{stat.label}</span>
        </>
    );
    return stat.to === undefined
        ? <div className={className}>{content}</div>
        : <Link to={stat.to} className={className}>{content}</Link>;
}
