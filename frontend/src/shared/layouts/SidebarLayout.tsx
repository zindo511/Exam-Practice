import { useState, type ReactNode } from 'react';
import { Badge, Button, Drawer, Dropdown, Layout, Menu } from 'antd';
import { EditOutlined, KeyOutlined, LogoutOutlined, MailOutlined, MenuOutlined, MoreOutlined } from '@ant-design/icons';
import { Link, Outlet, useLocation } from 'react-router';
import { useAuth } from '../../features/auth/AuthContext';
import { ChangePasswordDialog } from '../../features/auth/ChangePasswordDialog';
import { EditProfileDialog } from '../../features/auth/EditProfileDialog';
import { LinkEmailDialog } from '../../features/auth/LinkEmailDialog';
import { BrandLogo } from '../BrandLogo';
import { initials } from '../initials';
import styles from './layouts.module.css';

export type SidebarMenuItem = {
    path: string;
    label: string;
    icon: ReactNode;
    /** Số việc đang chờ (ví dụ tài khoản chờ duyệt); 0 hoặc không có thì không hiện. */
    badge?: number;
};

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
    const [editingProfile, setEditingProfile] = useState(false);
    const [changingPassword, setChangingPassword] = useState(false);
    const [linkingEmail, setLinkingEmail] = useState(false);
    const current = menu.find((item) => pathname.startsWith(item.path));
    const fullWidth = fullWidthPaths.includes(pathname.replace(/\/$/, ''));

    const menuItems = menu.map((item) => ({
        key: item.path,
        icon: item.icon,
        label: (
            <Link to={item.path} onClick={() => setMenuOpen(false)} className={styles.menuLink}>
                <span>{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                    <Badge count={item.badge} overflowCount={99} aria-label={`${item.badge} việc đang chờ`} />
                )}
            </Link>
        ),
    }));

    const userMenu = {
        items: [
            {
                key: 'info',
                disabled: true,
                label: (
                    <div className={styles.menuUserHeader}>
                        <div className={styles.menuUserName}>{user?.fullName}</div>
                        <div className={styles.menuUserRole}>@{user?.username} · {roleLabel}</div>
                        {user?.email && <div className={styles.menuUserEmail}>{user.email}</div>}
                    </div>
                ),
            },
            { type: 'divider' as const },
            {
                key: 'profile',
                icon: <EditOutlined />,
                label: 'Cập nhật họ tên',
                onClick: () => {
                    setMenuOpen(false);
                    setEditingProfile(true);
                },
            },
            {
                key: 'email',
                icon: <MailOutlined />,
                label: user?.email ? 'Đổi email' : 'Liên kết email',
                onClick: () => {
                    setMenuOpen(false);
                    setLinkingEmail(true);
                },
            },
            {
                key: 'password',
                icon: <KeyOutlined />,
                label: 'Đổi mật khẩu',
                onClick: () => {
                    setMenuOpen(false);
                    setChangingPassword(true);
                },
            },
            {
                key: 'logout',
                icon: <LogoutOutlined />,
                label: 'Đăng xuất',
                danger: true,
                onClick: logout,
            },
        ],
    };

    const userCard = (
        <div className={styles.siderUser}>
            <Dropdown trigger={['click']} placement="topLeft" menu={userMenu}>
                <button type="button" className={styles.siderUserTrigger} aria-label="Tài khoản">
                    <span aria-hidden="true" className={styles.avatar}>{initials(user?.fullName)}</span>
                    <div className={styles.userText}>
                        <div className={styles.userName}>{user?.fullName}</div>
                        <div className={styles.userRole}>{roleLabel}</div>
                    </div>
                    <MoreOutlined aria-hidden="true" className={styles.userChevron} />
                </button>
            </Dropdown>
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
                        <Dropdown trigger={['click']} placement="bottomRight" menu={userMenu}>
                            <button type="button" className={styles.mobileUserTrigger} aria-label="Tài khoản">
                                <span aria-hidden="true" className={styles.avatar}>{initials(user?.fullName)}</span>
                            </button>
                        </Dropdown>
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
            {editingProfile && <EditProfileDialog onClose={() => setEditingProfile(false)} />}
            {changingPassword && <ChangePasswordDialog onClose={() => setChangingPassword(false)} />}
            {linkingEmail && <LinkEmailDialog onClose={() => setLinkingEmail(false)} />}
        </Layout>
    );
}
