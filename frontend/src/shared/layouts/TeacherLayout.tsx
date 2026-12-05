import { useState } from 'react';
import { Button, Drawer, Layout, Menu } from 'antd';
import { CalendarOutlined, FileTextOutlined, LogoutOutlined, MenuOutlined, ProfileOutlined } from '@ant-design/icons';
import { Link, Outlet, useLocation } from 'react-router';
import { useAuth } from '../../features/auth/AuthContext';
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
            <Button
                type="text"
                icon={<LogoutOutlined />}
                aria-label="Đăng xuất"
                title="Đăng xuất"
                onClick={logout}
            />
        </div>
    );

    return (
        <Layout className={styles.page}>
            <Layout.Sider theme="light" width={240} className={styles.sider}>
                <Link to="/teacher/questions" className={styles.siderBrand}>
                    <span aria-hidden="true" className={styles.brandMark}>EP</span>
                    Exam Practice
                </Link>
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
                            <span aria-hidden="true" className={styles.brandMark}>EP</span>
                            Exam Practice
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
                    <Outlet />
                </Layout.Content>
            </Layout>

            <Drawer
                placement="left"
                open={menuOpen}
                onClose={() => setMenuOpen(false)}
                size={260}
                className={styles.drawer}
                title={(
                    <Link to="/teacher/questions" className={styles.headerBrand} onClick={() => setMenuOpen(false)}>
                        <span aria-hidden="true" className={styles.brandMark}>EP</span>
                        Exam Practice
                    </Link>
                )}
            >
                <div className={styles.drawerBody}>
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
