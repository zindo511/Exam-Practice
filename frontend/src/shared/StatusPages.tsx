import { useEffect } from 'react';
import { Button, Flex, Result, Spin } from 'antd';
import { Navigate, useNavigate, useRouteError } from 'react-router';
import { useAuth } from '../features/auth/AuthContext';
import { HOME } from '../features/auth/RequireRole';
import { useDocumentTitle } from './useDocumentTitle';

/** Trang chính theo vai trò của người đang đăng nhập; chưa đăng nhập thì là trang đăng nhập. */
function useHomePath(): string {
    const { user } = useAuth();
    return user === null ? '/login' : HOME[user.role];
}

/** Địa chỉ gốc "/": về trang chính của vai trò. */
export function HomeRedirect() {
    const { user, hasToken, error } = useAuth();
    if (!hasToken || (user === null && error !== null)) {
        return <Navigate to="/login" replace />;
    }
    if (user === null) {
        // Đang tải thông tin người dùng.
        return (
            <Flex justify="center" align="center" style={{ minHeight: '100vh' }}>
                <Spin size="large" />
            </Flex>
        );
    }
    return <Navigate to={HOME[user.role]} replace />;
}

/** Địa chỉ không có trang nào, ví dụ gõ sai hoặc link cũ. */
export function NotFoundPage() {
    useDocumentTitle('Không tìm thấy trang');
    const home = useHomePath();
    const navigate = useNavigate();
    return (
        <Flex justify="center" align="center" style={{ minHeight: '100vh', padding: 16 }}>
            <Result
                status="404"
                title="Không tìm thấy trang"
                subTitle="Địa chỉ này không tồn tại, hoặc trang đã được chuyển đi."
                extra={<Button type="primary" size="large" onClick={() => navigate(home)}>Về trang chính</Button>}
            />
        </Flex>
    );
}

/**
 * Lỗi không lường trước khi hiện trang (lỗi giao diện, không phải lỗi API đã xử lý). Thay cho màn trắng: cho tải
 * lại trang hoặc về trang chính. Chi tiết chỉ ghi ra console.
 */
export function ErrorPage() {
    const error = useRouteError();
    useDocumentTitle('Đã có lỗi');
    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <Flex justify="center" align="center" style={{ minHeight: '100vh', padding: 16 }}>
            <Result
                status="500"
                title="Đã có lỗi xảy ra"
                subTitle="Trang gặp lỗi không lường trước. Tải lại trang thường sẽ hết; nếu vẫn lỗi, hãy báo cho giáo viên hoặc quản trị."
                extra={[
                    <Button key="reload" type="primary" size="large" onClick={() => window.location.reload()}>
                        Tải lại trang
                    </Button>,
                    <Button key="home" size="large" href="/">Về trang chính</Button>,
                ]}
            />
        </Flex>
    );
}
