import { CalendarOutlined, DashboardOutlined, FileTextOutlined, TeamOutlined } from '@ant-design/icons';
import { SidebarLayout, type SidebarMenuItem } from './SidebarLayout';

const MENU: SidebarMenuItem[] = [
    { path: '/admin/overview', label: 'Tổng quan', icon: <DashboardOutlined /> },
    { path: '/admin/users', label: 'Người dùng', icon: <TeamOutlined /> },
    { path: '/admin/exams', label: 'Đề thi', icon: <FileTextOutlined /> },
    { path: '/admin/sessions', label: 'Kỳ thi', icon: <CalendarOutlined /> },
];

export function AdminLayout() {
    return <SidebarLayout menu={MENU} homePath="/admin/overview" roleLabel="Quản trị viên" />;
}
