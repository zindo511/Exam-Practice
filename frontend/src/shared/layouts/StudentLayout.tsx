import type { ReactNode } from 'react';
import { Button, Flex, Layout } from 'antd';
import { LogoutOutlined } from '@ant-design/icons';
import { Link, Outlet, useLocation } from 'react-router';
import { useAuth } from '../../features/auth/AuthContext';
import { initials } from '../initials';
import styles from './layouts.module.css';

/**
 * Khung trang học sinh: một thanh trên cùng có logo quay về trang chính, điều hướng nhanh và tài khoản. Dùng làm
 * route cha (nội dung là `Outlet`), hoặc bọc `children` cho trang tự chọn có thanh trên hay không, như trang bài
 * làm. `wide` nới khung nội dung cho trang nhiều nội dung, như xem lại bài làm có bảng câu bên cạnh.
 */
export function StudentLayout({ children, wide = false }: { children?: ReactNode; wide?: boolean }) {
    const { user, logout } = useAuth();
    const { pathname } = useLocation();
    const onHome = pathname === '/student';

    return (
        <Layout className={styles.page}>
            <Layout.Header className={styles.header}>
                <div className={styles.headerLeft}>
                    <Link to="/student" className={styles.headerBrand}>
                        <span aria-hidden="true" className={styles.brandMark}>EP</span>
                        Exam Practice
                    </Link>
                    <nav aria-label="Điều hướng chính" className={styles.headerNav}>
                        <Link
                            to="/student"
                            aria-current={onHome ? 'page' : undefined}
                            className={onHome ? styles.navLinkActive : styles.navLink}
                        >
                            Kỳ thi của tôi
                        </Link>
                    </nav>
                </div>
                <Flex align="center" gap={12}>
                    <span aria-hidden="true" className={styles.avatar}>{initials(user?.fullName)}</span>
                    <span className={styles.userName}>{user?.fullName}</span>
                    <Button icon={<LogoutOutlined />} aria-label="Đăng xuất" onClick={logout}>
                        <span className={styles.logoutText}>Đăng xuất</span>
                    </Button>
                </Flex>
            </Layout.Header>
            <Layout.Content className={wide ? styles.studentContentWide : styles.studentContent}>
                {children ?? <Outlet />}
            </Layout.Content>
        </Layout>
    );
}
