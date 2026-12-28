import { useState, type ReactNode } from 'react';
import { Badge, Button, Drawer, Layout, Menu } from 'antd';
import { MenuOutlined } from '@ant-design/icons';
import { Link, useLocation } from 'react-router';
import { BrandLogo } from '../BrandLogo';
import { PageOutlet } from '../transitions';
import { HeaderAccount } from './HeaderAccount';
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
    /** Nhãn vai trò trong menu tài khoản. */
    roleLabel: string;
    /**
     * Trang tự chia cột có thanh bên riêng: nội dung chiếm hết bề rộng, không đệm và không giới hạn 1200px, để
     * thanh bên bám sát menu thay vì nổi giữa khoảng trống.
     */
    fullWidthPaths?: string[];
    /** Nút đặt cạnh tài khoản ở thanh đầu trang, ví dụ chuông thông báo. */
    headerExtra?: ReactNode;
};

/**
 * Khung trang có menu bên (giáo viên, quản trị): thanh đầu trang có logo, chuông và tài khoản; menu bên trái cố định
 * khi cuộn. Màn hẹp (≤ 768px) thì menu thu vào ngăn kéo, mở bằng nút ở thanh đầu trang.
 */
export function SidebarLayout({ menu, homePath, roleLabel, fullWidthPaths = [], headerExtra }: Props) {
    const { pathname } = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);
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
    const selectedKeys = current === undefined ? [] : [current.path];

    return (
        <Layout className={styles.page}>
            <Layout.Header className={`${styles.header} app-header`}>
                <div className={styles.headerInnerFull}>
                    <div className={styles.headerLeft}>
                        <Button
                            type="text"
                            className={styles.menuButton}
                            icon={<MenuOutlined />}
                            aria-label="Mở menu"
                            onClick={() => setMenuOpen(true)}
                        />
                        <Link to={homePath} className={styles.headerBrand}>
                            <BrandLogo size="sm" />
                        </Link>
                    </div>
                    <div className={styles.headerRight}>
                        {headerExtra}
                        <HeaderAccount roleLabel={roleLabel} />
                    </div>
                </div>
            </Layout.Header>

            <Layout hasSider className={styles.body}>
                <Layout.Sider theme="light" width={232} className={styles.sider}>
                    <Menu mode="inline" className={styles.menu} selectedKeys={selectedKeys} items={menuItems} />
                </Layout.Sider>
                {fullWidth ? (
                    <Layout.Content className={styles.teacherContentFull}>
                        <PageOutlet />
                    </Layout.Content>
                ) : (
                    <Layout.Content className={styles.teacherContent}>
                        <div className={styles.teacherInner}>
                            <PageOutlet />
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
                rootClassName="app-menu-drawer"
                title={(
                    <Link to={homePath} className={styles.headerBrand} onClick={() => setMenuOpen(false)}>
                        <BrandLogo size="sm" />
                    </Link>
                )}
            >
                <Menu mode="inline" className={styles.drawerMenu} selectedKeys={selectedKeys} items={menuItems} />
            </Drawer>
        </Layout>
    );
}
