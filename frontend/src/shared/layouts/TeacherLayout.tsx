import { useState } from 'react';
import { Button, Drawer, Layout, Menu, Tooltip } from 'antd';
import { CalendarOutlined, FileTextOutlined, LogoutOutlined, MenuOutlined, ProfileOutlined } from '@ant-design/icons';
import { Link, Outlet, useLocation } from 'react-router';
import { useAuth } from '../../features/auth/AuthContext';
import { BrandLogo } from '../BrandLogo';
import { initials } from '../initials';
import styles from './layouts.module.css';

const MENU = [
    { path: '/teacher/questions', label: 'Ngân hàng câu hỏi', icon: <ProfileOutlined /> },
    { path: '/teacher/exams', label: 'Đề thi', icon: <FileTextOutlined /> },
    { path: '/teacher/sessions', label: 'Kỳ thi', icon: <CalendarOutlined /> },
];

/**
 * Khung trang giáo viên: màn rộng có menu bên trái cố định khi cuộn và tài khoản ở đáy; màn hẹp (≤ 768px) đổi
 * sang thanh đầu trang gọn kèm ngăn kéo menu.
 */
export function TeacherLayout() {
    const { user, logout } = useAuth();
    const { pathname } = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);
    const current = MENU.find((item) => pathname.startsWith(item.path));

    const menuItems = MENU.map((item) => ({
        key: item.path,
        icon: item.icon,
        label: <Link to={item.path} onClick={() => setMenuOpen(false)}>{item.label}</Link>,
    }));

    const userCard = (
        <div className={styles.siderUser}>
            <span aria-hidden="true" className={styles.avatar}>{initials(user?.fullName)}</span>
            <div className={styles.userText}>
                <div className={styles.userName}>{user?.fullName}</div>
                <div className={styles.userRole}>Giáo viên</div>
            </div>
            <Tooltip title="Đăng xuất">
                <Button
                    type="text"
                    size="small"
                    className={styles.logoutIcon}
                    icon={<LogoutOutlined />}
                    aria-label="Đăng xuất"
                    onClick={logout}
                />
            </Tooltip>
        </div>
    );

    return (
        <Layout className={styles.page}>
            <Layout.Sider theme="light" width={252} className={styles.sider}>
                <div className={styles.siderTop}>
                    <Link to="/teacher/questions" className={styles.siderBrand}>
                        <BrandLogo size="sm" />
                    </Link>
                </div>
                <div className={styles.siderSectionLabel}>Không gian làm việc</div>
                <Menu
                    mode="inline"
                    className={styles.menu}
                    selectedKeys={current === undefined ? [] : [current.path]}
                    items={menuItems}
                />
                {userCard}
            </Layout.Sider>

            <Layout className={styles.teacherMain}>
                <header className={styles.mobileBar}>
                    <div className={styles.mobileBarLeft}>
                        <Button
                            type="text"
                            icon={<MenuOutlined />}
                            aria-label="Mở menu"
                            onClick={() => setMenuOpen(true)}
                        />
                        <Link to="/teacher/questions" className={styles.headerBrand}>
                            <BrandLogo size="sm" />
                        </Link>
                    </div>
                    <div className={styles.mobileBarRight}>
                        <span aria-hidden="true" className={styles.avatar}>{initials(user?.fullName)}</span>
                        <Button
                            type="text"
                            icon={<LogoutOutlined />}
                            aria-label="Đăng xuất"
                            title="Đăng xuất"
                            onClick={logout}
                        />
                    </div>
                </header>
                <Layout.Content className={styles.teacherContent}>
                    <div className={styles.teacherInner}>
                        <Outlet />
                    </div>
                </Layout.Content>
            </Layout>

            <Drawer
                placement="left"
                open={menuOpen}
                onClose={() => setMenuOpen(false)}
                size={268}
                className={styles.drawer}
                title={(
                    <Link to="/teacher/questions" className={styles.headerBrand} onClick={() => setMenuOpen(false)}>
                        <BrandLogo size="sm" />
                    </Link>
                )}
            >
                <div className={styles.drawerBody}>
                    <div className={styles.siderSectionLabel}>Không gian làm việc</div>
                    <Menu
                        mode="inline"
                        className={styles.drawerMenu}
                        selectedKeys={current === undefined ? [] : [current.path]}
                        items={menuItems}
                    />
                    {userCard}
                </div>
            </Drawer>
        </Layout>
    );
}
