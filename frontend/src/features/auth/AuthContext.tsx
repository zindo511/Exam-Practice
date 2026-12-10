import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FullPageSpin } from '../../shared/CenteredPage';
import { restoreSession, setUnauthenticatedHandler } from '../../shared/http';
import { clearToken, getToken, saveToken } from '../../shared/token';
import { getCurrentUser, login as loginApi, logout as logoutApi, type CurrentUser } from './api';

const CURRENT_USER = ['current-user'];

type Auth = {
    /** `null` khi chưa đăng nhập, hoặc đã có token nhưng chưa tải xong thông tin người dùng. */
    user: CurrentUser | null;
    hasToken: boolean;
    /** Lỗi khi tải thông tin người dùng lúc mở lại trang. */
    error: Error | null;
    retry: () => void;
    login: (username: string, password: string) => Promise<void>;
    /** Cập nhật cache người dùng hiện tại sau khi sửa hồ sơ (không cần tải lại trang). */
    updateUser: (next: CurrentUser) => void;
    /** Đăng xuất chủ động: thu hồi refresh token ở server rồi xóa phiên trong tab. */
    logout: () => void;
};

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const queryClient = useQueryClient();
    const [hasToken, setHasToken] = useState(() => getToken() !== null);
    // Access token chỉ ở bộ nhớ: mở trang thì khôi phục phiên từ cookie trước khi hiện gì (ADR-0029).
    const [restoring, setRestoring] = useState(() => getToken() === null);
    const { data, error, refetch } = useQuery({
        queryKey: CURRENT_USER,
        queryFn: getCurrentUser,
        enabled: hasToken,
        staleTime: Infinity,
    });

    /** Xóa phiên trong tab. Tự đăng xuất vì 401 chỉ làm bước này: cookie lúc đó có thể của người khác (ADR-0029). */
    const clearSession = useCallback(() => {
        clearToken();
        setHasToken(false);
        queryClient.clear();
    }, [queryClient]);

    /** Không chờ server: lỗi mạng thì bỏ qua, refresh token tự hết hạn. */
    const logout = useCallback(() => {
        void logoutApi().catch(() => undefined);
        clearSession();
    }, [clearSession]);

    /** Tải xong thông tin người dùng mới coi là đã đăng nhập; lỗi giữa chừng thì bỏ token. */
    const login = useCallback(async (username: string, password: string) => {
        const { accessToken } = await loginApi(username, password);
        saveToken(accessToken);
        try {
            queryClient.setQueryData(CURRENT_USER, await getCurrentUser());
        } catch (e) {
            clearToken();
            throw e;
        }
        setHasToken(true);
    }, [queryClient]);

    useEffect(() => {
        if (!restoring) {
            return;
        }
        let active = true;
        void restoreSession().then((restored) => {
            if (active) {
                setHasToken(restored);
                setRestoring(false);
            }
        });
        return () => {
            active = false;
        };
    }, [restoring]);

    useEffect(() => {
        setUnauthenticatedHandler(clearSession);
        return () => setUnauthenticatedHandler(null);
    }, [clearSession]);

    const updateUser = useCallback((next: CurrentUser) => {
        queryClient.setQueryData(CURRENT_USER, next);
    }, [queryClient]);

    const auth = useMemo<Auth>(() => ({
        user: hasToken ? data ?? null : null,
        hasToken,
        error,
        retry: () => void refetch(),
        login,
        updateUser,
        logout,
    }), [hasToken, data, error, refetch, login, updateUser, logout]);

    return <AuthContext value={auth}>{restoring ? <FullPageSpin /> : children}</AuthContext>;
}

export function useAuth(): Auth {
    const auth = useContext(AuthContext);
    if (auth === null) {
        throw new Error('useAuth phải nằm trong AuthProvider');
    }
    return auth;
}
