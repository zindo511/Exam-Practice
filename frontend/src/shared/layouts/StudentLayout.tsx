import type { ReactNode } from 'react';
import { Button, Flex, Layout } from 'antd';
import { LogoutOutlined } from '@ant-design/icons';
import { Outlet } from 'react-router';
import { useAuth } from '../../features/auth/AuthContext';
import { initials } from '../initials';
import styles from './layouts.module.css';

/**
 * Khung trang học sinh: một thanh trên cùng, không có menu. Dùng làm route cha (nội dung là `Outlet`), hoặc
 * bọc `children` cho trang tự chọn có thanh trên hay không, như trang bài làm.
 */
export function StudentLayout({ children }: { children?: ReactNode }) {
    const { user, logout } = useAuth();

    return (
        <Layout className={styles.page}>
            <Layout.Header className={styles.header}>
                <div className={styles.headerBrand}>
                    <span aria-hidden="true" className={styles.brandMark}>EP</span>
                    Exam Practice
                </div>
                <Flex align="center" gap={12}>
                    <span aria-hidden="true" className={styles.avatar}>{initials(user?.fullName)}</span>
                    <span className={styles.userName}>{user?.fullName}</span>
                    <Button icon={<LogoutOutlined />} aria-label="Đăng xuất" onClick={logout}>
                        <span className={styles.logoutText}>Đăng xuất</span>
                    </Button>
                </Flex>
            </Layout.Header>
            <Layout.Content className={styles.studentContent}>
                {children ?? <Outlet />}
            </Layout.Content>
        </Layout>
    );
}
