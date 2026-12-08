import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ApiError, http, restoreSession, setUnauthenticatedHandler } from './http';
import { clearToken, getToken, saveToken } from './token';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
    clearToken();
    fetchMock.mockReset();
    setUnauthenticatedHandler(null);
    vi.unstubAllGlobals();
});

function problem(status: number, body: object): Response {
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/problem+json' } });
}

async function failure(call: Promise<unknown>): Promise<ApiError> {
    const error = await call.then(() => null, (e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    return error as ApiError;
}

test('gửi token khi đã đăng nhập', async () => {
    saveToken('abc');
    fetchMock.mockResolvedValue(Response.json({ id: 1 }));

    expect(await http.get('/api/users/me')).toEqual({ id: 1 });
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toEqual({ Authorization: 'Bearer abc' });
});

test('không gửi token khi chưa đăng nhập; body là JSON', async () => {
    fetchMock.mockResolvedValue(Response.json({}));

    await http.post('/api/auth/login', { username: 'an' });

    expect(fetchMock.mock.calls[0]?.[1]?.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe('{"username":"an"}');
});

test('204 không có body', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    expect(await http.post('/api/x')).toBeUndefined();
});

test('ProblemDetail thành ApiError có code và lỗi từng field', async () => {
    fetchMock.mockResolvedValue(problem(400, {
        code: 'VALIDATION_FAILED', detail: 'Dữ liệu không hợp lệ', errors: [{ field: 'username', message: 'Trống' }],
    }));

    const error = await failure(http.post('/api/x', {}));

    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_FAILED', message: 'Dữ liệu không hợp lệ' });
    expect(error.errors).toEqual([{ field: 'username', message: 'Trống' }]);
});

test('body không phải ProblemDetail thì báo lỗi chung', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 500 }));

    expect((await failure(http.get('/api/x'))).code).toBe('UNKNOWN_ERROR');
});

test('không gọi được máy chủ', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    expect(await failure(http.get('/api/x'))).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
});

const EXPIRED = problem(401, { code: 'UNAUTHENTICATED', detail: 'Bạn cần đăng nhập' });

/** JWT giả: chỉ phần payload có nghĩa với giao diện. `n` để hai token của cùng một người khác nhau. */
function jwt(sub: string, n = 1): string {
    return `h.${btoa(JSON.stringify({ sub, n })).replace(/=+$/, '')}.s`;
}

function onRefresh(handle: () => Response | Promise<Response>, other: () => Response = () => Response.json({ ok: true })) {
    fetchMock.mockImplementation(async (input, init) => {
        if (input === '/api/auth/refresh') {
            return handle();
        }
        const auth = (init?.headers as Record<string, string> | undefined)?.['Authorization'];
        return auth === `Bearer ${jwt('1')}` ? EXPIRED.clone() : other();
    });
}

test('token hết hạn thì làm mới rồi gửi lại request bằng token mới', async () => {
    saveToken(jwt('1'));
    onRefresh(() => Response.json({ accessToken: jwt('1', 2) }));

    expect(await http.get('/api/x')).toEqual({ ok: true });

    expect(getToken()).toBe(jwt('1', 2));
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual(['/api/x', '/api/auth/refresh', '/api/x']);
});

test('nhiều request cùng hết hạn chỉ làm mới một lần', async () => {
    saveToken(jwt('1'));
    onRefresh(() => Response.json({ accessToken: jwt('1', 2) }));

    await Promise.all([http.get('/api/a'), http.get('/api/b'), http.get('/api/c')]);

    expect(fetchMock.mock.calls.filter((call) => call[0] === '/api/auth/refresh')).toHaveLength(1);
});

test('không làm mới được thì gọi handler', async () => {
    saveToken(jwt('1'));
    const handler = vi.fn();
    setUnauthenticatedHandler(handler);
    onRefresh(() => problem(401, { code: 'REFRESH_TOKEN_INVALID', detail: 'Hết phiên' }));

    expect((await failure(http.get('/api/x'))).code).toBe('UNAUTHENTICATED');
    expect(handler).toHaveBeenCalledOnce();
});

test('lỗi mạng khi làm mới thì giữ phiên', async () => {
    saveToken(jwt('1'));
    const handler = vi.fn();
    setUnauthenticatedHandler(handler);
    onRefresh(() => Promise.reject(new TypeError('Failed to fetch')));

    await failure(http.get('/api/x'));

    expect(handler).not.toHaveBeenCalled();
    expect(getToken()).toBe(jwt('1'));
});

test('token mới là của người khác thì về đăng nhập, không đổi người', async () => {
    saveToken(jwt('1'));
    const handler = vi.fn();
    setUnauthenticatedHandler(handler);
    onRefresh(() => Response.json({ accessToken: jwt('2') }));

    await failure(http.get('/api/x'));

    expect(handler).toHaveBeenCalledOnce();
    expect(getToken()).toBe(jwt('1'));
});

test('sai mật khẩu không phải hết hạn token', async () => {
    saveToken(jwt('1'));
    const handler = vi.fn();
    setUnauthenticatedHandler(handler);
    fetchMock.mockResolvedValue(problem(401, { code: 'INVALID_CREDENTIALS', detail: 'Sai' }));

    await failure(http.post('/api/auth/login', {}));

    expect(handler).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledOnce();
});

test('lỗi 401 đến muộn của người trước không đăng xuất và không gửi lại bằng token của người mới', async () => {
    saveToken(jwt('1'));
    const handler = vi.fn();
    setUnauthenticatedHandler(handler);
    fetchMock.mockImplementation(async () => {
        clearToken();
        saveToken(jwt('2'));
        return EXPIRED.clone();
    });

    await failure(http.get('/api/x'));

    expect(handler).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledOnce();
});

test('mở trang thì khôi phục phiên từ cookie', async () => {
    fetchMock.mockResolvedValue(Response.json({ accessToken: jwt('1') }));

    expect(await restoreSession()).toBe(true);

    expect(getToken()).toBe(jwt('1'));
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/auth/refresh');
});

test('không có cookie hợp lệ thì chưa đăng nhập', async () => {
    fetchMock.mockResolvedValue(problem(401, { code: 'REFRESH_TOKEN_INVALID', detail: 'Hết phiên' }));

    expect(await restoreSession()).toBe(false);
    expect(getToken()).toBeNull();
});

test('khôi phục hai lần cùng lúc chỉ gọi /refresh một lần', async () => {
    fetchMock.mockImplementation(async () => Response.json({ accessToken: jwt('1') }));

    await Promise.all([restoreSession(), restoreSession()]);

    expect(fetchMock).toHaveBeenCalledOnce();
});
