import { CalendarOutlined, DashboardOutlined, FileTextOutlined, TeamOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { getUserStats } from '../../features/admin/api';
import { SidebarLayout, type SidebarMenuItem } from './SidebarLayout';

/**
 * Khung trang quản trị. Mục "Người dùng" hiện số giáo viên chờ duyệt để admin không bỏ sót; số này tải lại mỗi phút
 * và sau mỗi thao tác với tài khoản (cùng khóa truy vấn với trang Tổng quan).
 */
export function AdminLayout() {
    const stats = useQuery({ queryKey: ['admin', 'stats', 'users'], queryFn: getUserStats, refetchInterval: 60_000 });

    const menu: SidebarMenuItem[] = [
        { path: '/admin/overview', label: 'Tổng quan', icon: <DashboardOutlined /> },
        { path: '/admin/users', label: 'Người dùng', icon: <TeamOutlined />, badge: stats.data?.pending },
        { path: '/admin/exams', label: 'Đề thi', icon: <FileTextOutlined /> },
        { path: '/admin/sessions', label: 'Kỳ thi', icon: <CalendarOutlined /> },
    ];

    return <SidebarLayout menu={menu} homePath="/admin/overview" roleLabel="Quản trị viên" />;
}
