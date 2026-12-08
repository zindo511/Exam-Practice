import { Button } from 'antd';
import { Navigate, Outlet, useLocation } from 'react-router';
import { FullPageSpin } from '../../shared/CenteredPage';
import { StatusView } from '../../shared/StatusView';
import type { Role } from './api';
import { useAuth } from './AuthContext';
import { withNext } from './nextPath';

/** Trang chủ của từng vai trò. */
export const HOME: Record<Role, string> = {
    STUDENT: '/student',
    TEACHER: '/teacher',
    ADMIN: '/admin',
};

/** Chỉ cho vai trò `role` vào các trang con. Đây chỉ là điều hướng; quyền thật do backend kiểm tra. */
export function RequireRole({ role }: { role: Role }) {
    const { user, hasToken, error, retry, logout } = useAuth();
    const location = useLocation();

    // Nhớ trang đang mở (ví dụ link tham gia kỳ thi) để đăng nhập xong quay lại đúng trang đó.
    if (!hasToken) {
        return <Navigate to={withNext('/login', location.pathname + location.search)} replace />;
    }
    if (user === null && error !== null) {
        return (
            <StatusView
                status="warning"
                title="Không thể tải thông tin tài khoản"
                subTitle={error.message}
                extra={(
                    <>
                        <Button key="retry" type="primary" size="large" onClick={retry}>Thử lại</Button>
                        <Button key="logout" size="large" onClick={logout}>Đăng xuất</Button>
                    </>
                )}
            />
        );
    }
    if (user === null) {
        return <FullPageSpin />;
    }
    if (user.role !== role) {
        return <Navigate to={HOME[user.role]} replace />;
    }
    return <Outlet />;
}
