import { Button, Layout, Menu } from 'antd';
import { CalendarOutlined, FileTextOutlined, LogoutOutlined, ProfileOutlined } from '@ant-design/icons';
import { Link, Outlet, useLocation } from 'react-router';
import { useAuth } from '../../features/auth/AuthContext';
import styles from './layouts.module.css';

const MENU = [
    { path: '/teacher/questions', label: 'Ngân hàng câu hỏi', icon: <ProfileOutlined /> },
    { path: '/teacher/exams', label: 'Đề thi', icon: <FileTextOutlined /> },
    { path: '/teacher/sessions', label: 'Kỳ thi', icon: <CalendarOutlined /> },
];

/** Chữ cái đầu của họ tên (tối đa 2), ví dụ "Nguyễn Văn An" thành "NA". */
export function initials(name: string | null | undefined): string {
    const words = (name ?? '').trim().split(/\s+/).filter((word) => word !== '');
    if (words.length === 0) {
        return '?';
    }
    const first = words[0]!.charAt(0);
    const last = words.length > 1 ? words[words.length - 1]!.charAt(0) : '';
    return (first + last).toLocaleUpperCase('vi');
}

/**
 * Khung trang giáo viên: menu bên trái cố định khi cuộn, tài khoản ở đáy menu; màn hẹp thì menu thu lại
 * thành nút.
 */
export function TeacherLayout() {
    const { user, logout } = useAuth();
    const { pathname } = useLocation();
    const current = MENU.find((item) => pathname.startsWith(item.path));

    return (
        <Layout className={styles.page}>
            <Layout.Sider
                theme="light"
                width={240}
                breakpoint="md"
                collapsedWidth={0}
                // Nút mở menu ở màn hẹp; mặc định nằm thấp, đè lên tiêu đề trang.
                zeroWidthTriggerStyle={{ top: 12 }}
                className={styles.sider}
            >
                <div className={styles.siderBrand}>
                    <span aria-hidden="true" className={styles.brandMark}>EP</span>
                    Exam Practice
                </div>
                <Menu
                    mode="inline"
                    className={styles.menu}
                    selectedKeys={current === undefined ? [] : [current.path]}
                    items={MENU.map((item) => ({
                        key: item.path,
                        icon: item.icon,
                        label: <Link to={item.path}>{item.label}</Link>,
                    }))}
                />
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
            </Layout.Sider>
            <Layout.Content className={styles.teacherContent}>
                <Outlet />
            </Layout.Content>
        </Layout>
    );
}
