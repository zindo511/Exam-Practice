import { useState, type ReactNode } from 'react';
import { Badge, Button, Drawer, Layout, Menu } from 'antd';
import { MenuOutlined, MoreOutlined } from '@ant-design/icons';
import { Link, Outlet, useLocation } from 'react-router';
import { AccountDialogs, AccountMenu, type AccountAction } from '../../features/auth/AccountMenu';
import { useAuth } from '../../features/auth/AuthContext';
import { BrandLogo } from '../BrandLogo';
import { initials } from '../initials';
import styles from './layouts.module.css';
import { SIDER_WIDTH } from './siderWidth';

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
    /** Dòng đặt ngay trên thẻ tài khoản ở thanh bên màn rộng, ví dụ thông báo. */
    siderExtra?: ReactNode;
    /** Nút đặt cạnh ảnh đại diện ở thanh đầu trang màn hẹp. */
    mobileExtra?: ReactNode;
};

/**
 * Khung trang có menu bên (giáo viên, quản trị): màn rộng có menu bên trái cố định khi cuộn và tài khoản ở đáy;
 * màn hẹp (≤ 768px) đổi sang thanh đầu trang gọn kèm ngăn kéo menu.
 */
export function SidebarLayout({ menu, homePath, roleLabel, fullWidthPaths = [], siderExtra, mobileExtra }: Props) {
    const { user } = useAuth();
    const { pathname } = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);
    const [accountDialog, setAccountDialog] = useState<AccountAction | null>(null);
    const current = menu.find((item) => pathname.startsWith(item.path));
    const fullWidth = fullWidthPaths.includes(pathname.replace(/\/$/, ''));

    function openAccountDialog(action: AccountAction) {
        setMenuOpen(false);
        setAccountDialog(action);
    }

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

    const renderFooter = (extra?: ReactNode) => (
        <div className={styles.siderUser}>
            {extra}
            <AccountMenu
                roleLabel={roleLabel}
                placement="topLeft"
                openClassName={styles.triggerOpen}
                onAction={openAccountDialog}
            >
                <button type="button" className={styles.siderUserTrigger} aria-label="Tài khoản">
                    <span aria-hidden="true" className={styles.avatar}>{initials(user?.fullName)}</span>
                    <div className={styles.userText}>
                        <div className={styles.userName}>{user?.fullName}</div>
                        <div className={styles.userRole}>{roleLabel}</div>
                    </div>
                    <MoreOutlined aria-hidden="true" className={styles.userChevron} />
                </button>
            </AccountMenu>
        </div>
    );

    return (
        <Layout className={styles.page}>
            <Layout.Sider theme="light" width={SIDER_WIDTH} className={styles.sider}>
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
                {renderFooter(siderExtra)}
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
                        {mobileExtra}
                        <AccountMenu
                            roleLabel={roleLabel}
                            placement="bottomRight"
                            openClassName={styles.mobileTriggerOpen}
                            onAction={openAccountDialog}
                        >
                            <button type="button" className={styles.mobileUserTrigger} aria-label="Tài khoản">
                                <span aria-hidden="true" className={styles.avatar}>{initials(user?.fullName)}</span>
                            </button>
                        </AccountMenu>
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
                    {renderFooter()}
                </div>
            </Drawer>
            <AccountDialogs active={accountDialog} onClose={() => setAccountDialog(null)} />
        </Layout>
    );
}
