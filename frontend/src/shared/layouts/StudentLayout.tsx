import { useState, type ReactNode } from 'react';
import { Dropdown, Layout } from 'antd';
import { DownOutlined, EditOutlined, KeyOutlined, LogoutOutlined, MailOutlined } from '@ant-design/icons';
import { Link, Outlet } from 'react-router';
import { useAuth } from '../../features/auth/AuthContext';
import { ChangePasswordDialog } from '../../features/auth/ChangePasswordDialog';
import { EditProfileDialog } from '../../features/auth/EditProfileDialog';
import { LinkEmailDialog } from '../../features/auth/LinkEmailDialog';
import { BrandLogo } from '../BrandLogo';
import { initials } from '../initials';
import styles from './layouts.module.css';

/**
 * Khung trang học sinh: một thanh trên cùng có logo (quay về "Kỳ thi của tôi") và tài khoản. Học sinh chỉ có một
 * trang chính nên không có thanh điều hướng. Dùng làm route cha (nội dung là `Outlet`), hoặc bọc `children` cho
 * trang tự chọn có thanh trên hay không, như trang bài làm. `wide` nới cả khung nội dung lẫn thanh trên (để logo và
 * nội dung luôn thẳng một mép) cho trang nhiều nội dung, như xem lại bài làm có bảng câu bên cạnh.
 */
export function StudentLayout({ children, wide = false }: { children?: ReactNode; wide?: boolean }) {
    const { user, logout } = useAuth();
    const [editingProfile, setEditingProfile] = useState(false);
    const [changingPassword, setChangingPassword] = useState(false);
    const [linkingEmail, setLinkingEmail] = useState(false);

    return (
        <Layout className={styles.page}>
            <Layout.Header className={styles.header}>
                <div className={wide ? styles.headerInnerWide : styles.headerInner}>
                    <Link to="/student" className={styles.headerBrand} aria-label="Kỳ thi của tôi">
                        <BrandLogo size="sm" />
                    </Link>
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
                                            {user?.email && <div className={styles.menuUserEmail}>{user.email}</div>}
                                        </div>
                                    ),
                                },
                                { type: 'divider' },
                                {
                                    key: 'profile',
                                    icon: <EditOutlined />,
                                    label: 'Cập nhật họ tên',
                                    onClick: () => setEditingProfile(true),
                                },
                                {
                                    key: 'email',
                                    icon: <MailOutlined />,
                                    label: user?.email ? 'Đổi email' : 'Liên kết email',
                                    onClick: () => setLinkingEmail(true),
                                },
                                {
                                    key: 'password',
                                    icon: <KeyOutlined />,
                                    label: 'Đổi mật khẩu',
                                    onClick: () => setChangingPassword(true),
                                },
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
            {editingProfile && <EditProfileDialog onClose={() => setEditingProfile(false)} />}
            {changingPassword && <ChangePasswordDialog onClose={() => setChangingPassword(false)} />}
            {linkingEmail && <LinkEmailDialog onClose={() => setLinkingEmail(false)} />}
        </Layout>
    );
}
