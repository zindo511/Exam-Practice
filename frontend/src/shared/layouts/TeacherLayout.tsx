import { CalendarOutlined, FileTextOutlined, ProfileOutlined, TeamOutlined } from '@ant-design/icons';
import { NotificationBell } from '../../features/notifications/NotificationBell';
import { useNotificationStream } from '../../features/notifications/stream';
import { SidebarLayout, type SidebarMenuItem } from './SidebarLayout';

const MENU: SidebarMenuItem[] = [
    { path: '/teacher/questions', label: 'Ngân hàng câu hỏi', icon: <ProfileOutlined /> },
    { path: '/teacher/exams', label: 'Đề thi', icon: <FileTextOutlined /> },
    { path: '/teacher/sessions', label: 'Kỳ thi', icon: <CalendarOutlined /> },
    { path: '/teacher/classrooms', label: 'Lớp học', icon: <TeamOutlined /> },
];

/** Trang Đề thi có cây thư mục riêng nên chiếm hết bề rộng. */
const FULL_WIDTH_PATHS = ['/teacher/exams', '/teacher/questions'];

export function TeacherLayout() {
    // Khung này có hai chuông (thanh bên và thanh trên điện thoại), nên mở stream ở đây để mỗi tab chỉ một kết nối.
    useNotificationStream();
    return (
        <SidebarLayout
            menu={MENU}
            homePath="/teacher/questions"
            roleLabel="Giáo viên"
            fullWidthPaths={FULL_WIDTH_PATHS}
            siderExtra={<NotificationBell variant="row" />}
            mobileExtra={<NotificationBell />}
        />
    );
}
