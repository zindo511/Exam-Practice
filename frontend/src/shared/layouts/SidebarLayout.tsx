import { useState, type ReactNode } from 'react';
import { Button, Drawer, Layout, Menu, Tooltip } from 'antd';
import { LogoutOutlined, MenuOutlined } from '@ant-design/icons';
import { Link, Outlet, useLocation } from 'react-router';
import { useAuth } from '../../features/auth/AuthContext';
import { BrandLogo } from '../BrandLogo';
import { initials } from '../initials';
import styles from './layouts.module.css';

export type SidebarMenuItem = { path: string; label: string; icon: ReactNode };

type Props = {
    menu: SidebarMenuItem[];
    /** Đường dẫn khi bấm logo. */
    homePath: string;
    /** Dòng dưới tên trong thẻ tài khoản. */
    roleLabel: string;
    /**
     * Trang tự chia cột có thanh bên riêng: nội dung chiếm hết bề rộng, không đệm và không giới hạn 1200px, để
     * thanh bên bám sát menu thay vì nổi giữa khoảng trống.
     */
    fullWidthPaths?: string[];
};

/**
 * Khung trang có menu bên (giáo viên, quản trị): màn rộng có menu bên trái cố định khi cuộn và tài khoản ở đáy;
 * màn hẹp (≤ 768px) đổi sang thanh đầu trang gọn kèm ngăn kéo menu.
 */
export function SidebarLayout({ menu, homePath, roleLabel, fullWidthPaths = [] }: Props) {
    const { user, logout } = useAuth();
    const { pathname } = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);
    const current = menu.find((item) => pathname.startsWith(item.path));
    const fullWidth = fullWidthPaths.includes(pathname.replace(/\/$/, ''));

    const menuItems = menu.map((item) => ({
        key: item.path,
        icon: item.icon,
        label: <Link to={item.path} onClick={() => setMenuOpen(false)}>{item.label}</Link>,
    }));

    const userCard = (
        <div className={styles.siderUser}>
            <span aria-hidden="true" className={styles.avatar}>{initials(user?.fullName)}</span>
            <div className={styles.userText}>
                <div className={styles.userName}>{user?.fullName}</div>
                <div className={styles.userRole}>{roleLabel}</div>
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
            <Layout.Sider theme="light" width={232} className={styles.sider}>
                <div className={styles.siderTop}>
                    <Link to={homePath} className={styles.siderBrand}>
                        <BrandLogo size="sm" />
                    </Link>
                </div>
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
                        <Link to={homePath} className={styles.headerBrand}>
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
                {fullWidth ? (
                    <Layout.Content className={styles.teacherContentFull}>
                        <Outlet />
                    </Layout.Content>
                ) : (
                    <Layout.Content className={styles.teacherContent}>
                        <div className={styles.teacherInner}>
                            <Outlet />
                        </div>
                    </Layout.Content>
                )}
            </Layout>

            <Drawer
                placement="left"
                open={menuOpen}
                onClose={() => setMenuOpen(false)}
                size={268}
                className={styles.drawer}
                title={(
                    <Link to={homePath} className={styles.headerBrand} onClick={() => setMenuOpen(false)}>
                        <BrandLogo size="sm" />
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
