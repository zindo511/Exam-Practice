import type { ReactNode } from 'react';
import { Dropdown, Layout } from 'antd';
import { DownOutlined, LogoutOutlined } from '@ant-design/icons';
import { Link, Outlet, useLocation } from 'react-router';
import { useAuth } from '../../features/auth/AuthContext';
import { BrandLogo } from '../BrandLogo';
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
                <div className={styles.headerInner}>
                    <div className={styles.headerLeft}>
                        <Link to="/student" className={styles.headerBrand}>
                            <BrandLogo size="sm" />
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
                    <Dropdown
                        trigger={['click']}
                        placement="bottomRight"
                        menu={{
                            items: [
                                {
                                    key: 'info',
                                    disabled: true,
                                    label: (
                                        <div className={styles.menuUserHeader}>
                                            <div className={styles.menuUserName}>{user?.fullName}</div>
                                            <div className={styles.menuUserRole}>Tài khoản học sinh</div>
                                        </div>
                                    ),
                                },
                                { type: 'divider' },
                                {
                                    key: 'logout',
                                    icon: <LogoutOutlined />,
                                    label: 'Đăng xuất',
                                    danger: true,
                                    onClick: logout,
                                },
                            ],
                        }}
                    >
                        <button type="button" className={styles.userTrigger} aria-label="Tài khoản">
                            <span aria-hidden="true" className={styles.avatar}>{initials(user?.fullName)}</span>
                            <span className={styles.userName}>{user?.fullName}</span>
                            <DownOutlined aria-hidden="true" className={styles.userChevron} />
                        </button>
                    </Dropdown>
                </div>
            </Layout.Header>
            <Layout.Content className={wide ? styles.studentContentWide : styles.studentContent}>
                {children ?? <Outlet />}
            </Layout.Content>
        </Layout>
    );
}
