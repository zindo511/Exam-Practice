import { getToken, saveToken, subjectOf } from './token';

/** Lỗi theo từng field của form (README 6.6). */
export type FieldError = { field: string; message: string };

/**
 * Lỗi từ API. Xử lý theo `code`, không so sánh `message` (README 6.6); `message` hiển thị được cho người
 * dùng. `status = 0` là không gọi được máy chủ.
 */
export class ApiError extends Error {
    readonly status: number;
    readonly code: string;
    readonly errors: FieldError[];

    constructor(status: number, code: string, message: string, errors: FieldError[] = []) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.code = code;
        this.errors = errors;
    }
}

type ProblemDetail = { code?: string; detail?: string; errors?: FieldError[] };

let onUnauthenticated: (() => void) | null = null;

/** Hàm được gọi khi không làm mới được phiên; AuthProvider dùng để về trang đăng nhập. */
export function setUnauthenticatedHandler(handler: (() => void) | null): void {
    onUnauthenticated = handler;
}

/** Kết quả gọi `/api/auth/refresh`: token mới, bị từ chối (401), hoặc lỗi mạng/máy chủ. */
type Renewal = { token: string } | 'rejected' | 'failed';

let refreshing: Promise<Renewal> | null = null;

function sameUser(a: string, b: string): boolean {
    const subject = subjectOf(a);
    return subject !== null && subject === subjectOf(b);
}

/**
 * Access token `staleToken` bị từ chối: đổi refresh token (cookie) lấy token mới (ADR-0029). Trả `true` khi đã có
 * token mới của cùng người, để gửi lại request.
 *
 * - Nhiều request cùng hết hạn chỉ gọi `/refresh` một lần; request đến sau lần làm mới thì dùng luôn token mới.
 * - `/refresh` trả 401 hoặc token mới là của người khác (tab khác vừa đăng nhập tài khoản khác) thì gọi
 *   `onUnauthenticated` để về màn đăng nhập.
 * - Lỗi mạng hoặc máy chủ thì giữ phiên, request sau sẽ thử lại.
 * - Trong lúc làm mới mà token đã đổi (đăng xuất, đăng nhập lại) thì không ghi đè.
 */
export async function renewToken(staleToken: string): Promise<boolean> {
    const current = getToken();
    if (current !== staleToken) {
        return current !== null && sameUser(current, staleToken);
    }
    return applyRenewal(staleToken, await refreshOnce());
}

/**
 * Mở trang (tải lại, tab mới) thì chưa có access token: thử lấy bằng refresh token trong cookie. Trả `true` khi đã
 * có token. Không ghi đè token của lần đăng nhập xảy ra trong lúc chờ.
 */
export async function restoreSession(): Promise<boolean> {
    const renewal = await refreshOnce();
    if (getToken() === null && typeof renewal === 'object') {
        saveToken(renewal.token);
    }
    return getToken() !== null;
}

/** Nhiều nơi cần làm mới cùng lúc thì chỉ gọi `/refresh` một lần, vì mỗi refresh token chỉ dùng được một lần. */
function refreshOnce(): Promise<Renewal> {
    refreshing ??= withRefreshLock(fetchRenewal).finally(() => {
        refreshing = null;
    });
    return refreshing;
}

async function fetchRenewal(): Promise<Renewal> {
    try {
        const response = await fetch('/api/auth/refresh', { method: 'POST' });
        if (response.ok) {
            return { token: ((await response.json()) as { accessToken: string }).accessToken };
        }
        return response.status === 401 ? 'rejected' : 'failed';
    } catch {
        return 'failed';
    }
}

function applyRenewal(staleToken: string, renewal: Renewal): boolean {
    const current = getToken();
    if (current !== staleToken) {
        return current !== null && sameUser(current, staleToken);
    }
    if (renewal === 'failed') {
        return false;
    }
    if (renewal === 'rejected' || !sameUser(renewal.token, staleToken)) {
        onUnauthenticated?.();
        return false;
    }
    saveToken(renewal.token);
    return true;
}

/**
 * Các tab dùng chung cookie: khóa giữa các tab để hai tab không cùng gửi một refresh token, vì server coi token
 * đã thu hồi bị dùng lại là bị đánh cắp và thu hồi mọi phiên.
 */
function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
    if (typeof navigator !== 'undefined' && 'locks' in navigator) {
        return navigator.locks.request('exam-practice.refresh', task);
    }
    return task();
}

/** `keepalive`: request vẫn được gửi nốt khi trang đóng hoặc tải lại. */
type RequestOptions = { keepalive?: boolean };

async function request<T>(
    method: string, path: string, body?: unknown, options: RequestOptions = {}, retried = false,
): Promise<T> {
    const token = getToken();
    const headers: Record<string, string> = {};
    if (token !== null) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    // FormData (tải file) thì để trình duyệt tự đặt Content-Type kèm boundary.
    const isForm = body instanceof FormData;
    if (body !== undefined && !isForm) {
        headers['Content-Type'] = 'application/json';
    }

    let response: Response;
    try {
        response = await fetch(path, {
            method,
            headers,
            keepalive: options.keepalive,
            body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
        });
    } catch {
        throw new ApiError(0, 'NETWORK_ERROR', 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
    }

    if (response.ok) {
        return (response.status === 204 ? undefined : await response.json()) as T;
    }

    const error = await toApiError(response);
    if (error.code === 'UNAUTHENTICATED' && token !== null && !retried && await renewToken(token)) {
        return request<T>(method, path, body, options, true);
    }
    throw error;
}

/** Backend luôn trả ProblemDetail; body khác (ví dụ lỗi của proxy) thì báo lỗi chung. */
async function toApiError(response: Response): Promise<ApiError> {
    const problem: ProblemDetail | null = await response.json().catch(() => null);
    if (problem?.code === undefined) {
        return new ApiError(response.status, 'UNKNOWN_ERROR', 'Máy chủ đang gặp sự cố. Thử lại sau ít phút.');
    }
    return new ApiError(response.status, problem.code, problem.detail ?? 'Đã có lỗi xảy ra.', problem.errors);
}

export const http = {
    get: <T>(path: string) => request<T>('GET', path),
    post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
    put: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('PUT', path, body, options),
    delete: <T>(path: string) => request<T>('DELETE', path),
};
