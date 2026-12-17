import { useEffect, useState } from 'react';
import { Button } from 'antd';
import { Navigate, useNavigate, useRouteError } from 'react-router';
import { useAuth } from '../features/auth/AuthContext';
import { HOME } from '../features/auth/RequireRole';
import { FullPageSpin } from './CenteredPage';
import { isChunkLoadError, reloadForNewVersion } from './staleChunk';
import { StatusView } from './StatusView';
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
        return <FullPageSpin />;
    }
    return <Navigate to={HOME[user.role]} replace />;
}

/** Địa chỉ không có trang nào, ví dụ gõ sai hoặc link cũ. */
export function NotFoundPage() {
    useDocumentTitle('Không tìm thấy trang');
    const home = useHomePath();
    return (
        <StatusView
            status="404"
            title="Không tìm thấy trang"
            subTitle="Địa chỉ này không tồn tại, hoặc trang đã được chuyển đi."
            actionLabel="Về trang chính"
            to={home}
        />
    );
}

/**
 * Lỗi không lường trước khi hiện trang (lỗi giao diện, không phải lỗi API đã xử lý). Thay cho màn trắng: cho tải
 * lại trang hoặc về trang chính. Chi tiết chỉ ghi ra console.
 *
 * Riêng lỗi tải chunk của trang (thường vì vừa deploy bản mới, xem staleChunk.ts) thì tự tải lại trang, chỉ hiện
 * trang lỗi khi vừa tải lại mà vẫn lỗi.
 */
export function ErrorPage() {
    const error = useRouteError();
    const navigate = useNavigate();
    const staleChunk = isChunkLoadError(error);
    const [reloading, setReloading] = useState(staleChunk);
    useDocumentTitle('Đã có lỗi');
    useEffect(() => {
        if (staleChunk && reloadForNewVersion()) {
            return;
        }
        setReloading(false);
        console.error(error);
    }, [error, staleChunk]);

    if (reloading) {
        return <FullPageSpin />;
    }
    return (
        <StatusView
            status="error"
            title="Đã có lỗi xảy ra"
            subTitle="Trang gặp lỗi không lường trước. Tải lại trang thường sẽ hết; nếu vẫn lỗi, hãy báo cho giáo viên hoặc quản trị."
            extra={(
                <>
                    <Button key="reload" type="primary" size="large" onClick={() => window.location.reload()}>
                        Tải lại trang
                    </Button>
                    <Button key="home" size="large" onClick={() => void navigate('/')}>
                        Về trang chính
                    </Button>
                </>
            )}
        />
    );
}
