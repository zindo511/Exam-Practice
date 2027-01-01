// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getUnreadCount, listNotifications, markAllNotificationsRead, markNotificationRead, type AppNotification } from './api';
import { NotificationBell } from './NotificationBell';

vi.mock('./api', async (importOriginal) => ({
    ...await importOriginal<typeof import('./api')>(),
    getUnreadCount: vi.fn(),
    listNotifications: vi.fn(),
    markNotificationRead: vi.fn(),
    markAllNotificationsRead: vi.fn(),
}));
vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ user: { role: 'TEACHER', email: null } }) }));

// jsdom không có ResizeObserver, mà khung nổi của Ant Design cần để canh vị trí.
vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
});

const unread: AppNotification = {
    id: 1, type: 'ATTEMPT_FINISHED', sessionId: 7, classroomId: null, title: 'Kiểm tra Toán 10',
    startAt: null, endAt: null, createdAt: new Date().toISOString(), read: false,
};
const read: AppNotification = {
    ...unread, id: 2, type: 'CLASS_JOIN_REQUESTED', sessionId: null, classroomId: 3, title: '10A1', read: true,
};

function serve(items: AppNotification[]) {
    vi.mocked(listNotifications).mockResolvedValue({
        content: items, page: 0, size: 10, totalElements: items.length, totalPages: 1,
    });
    vi.mocked(getUnreadCount).mockResolvedValue({ count: items.filter((item) => !item.read).length });
}

function CurrentPath() {
    return <output>{useLocation().pathname}</output>;
}

function renderBell() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
        <QueryClientProvider client={client}>
            <MemoryRouter initialEntries={['/teacher/exams']}>
                <NotificationBell />
                <Link to="/teacher/classrooms">Lớp học</Link>
                <CurrentPath />
            </MemoryRouter>
        </QueryClientProvider>,
    );
    return client;
}

/** Nút chuông ở thanh đầu trang. */
const bell = () => screen.getByRole('button', { name: /^Thông báo/ });
const isRinging = () => bell().querySelector('.anticon-bell')!.className.includes('iconRinging');
/** Khung còn trong trang một lúc để chạy hiệu ứng đóng, nên xem class thay vì xem còn phần tử không. */
const isOpen = () => document.querySelector('.ant-popover:not(.ant-popover-hidden, .ant-zoom-big-leave)') !== null;
const path = () => screen.getByRole('status').textContent;

describe('NotificationBell', () => {
    beforeEach(() => {
        vi.mocked(markNotificationRead).mockResolvedValue();
        vi.mocked(markAllNotificationsRead).mockResolvedValue();
    });

    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('đọc được số chưa đọc và chỉ tải danh sách khi mở', async () => {
        serve([unread, read]);
        renderBell();
        await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' });
        expect(listNotifications).not.toHaveBeenCalled();

        fireEvent.click(bell());

        expect(await screen.findByText('Kiểm tra Toán 10')).toBeTruthy();
        expect(screen.getAllByRole('img', { name: 'Chưa đọc' })).toHaveLength(1);
    });

    it('bấm thông báo chưa đọc thì đánh dấu đã đọc, mở trang liên quan và đóng khung', async () => {
        serve([unread, read]);
        renderBell();
        fireEvent.click(bell());

        fireEvent.click(await screen.findByText('Kiểm tra Toán 10'));

        expect(path()).toBe('/teacher/sessions/7');
        expect(isOpen()).toBe(false);
        await waitFor(() => expect(vi.mocked(markNotificationRead).mock.calls[0]?.[0]).toBe(1));
    });

    it('bấm thông báo đã đọc thì chỉ mở trang', async () => {
        serve([read]);
        renderBell();
        fireEvent.click(bell());

        fireEvent.click(await screen.findByText('10A1'));

        expect(path()).toBe('/teacher/classrooms/3');
        expect(markNotificationRead).not.toHaveBeenCalled();
    });

    it('đánh dấu đã đọc tất cả thì tải lại số chưa đọc và giữ khung mở', async () => {
        serve([unread]);
        renderBell();
        await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' });
        fireEvent.click(bell());
        const button = await screen.findByRole('button', { name: 'Đánh dấu đã đọc tất cả' });
        serve([{ ...unread, read: true }]);

        fireEvent.click(button);

        await screen.findByRole('button', { name: 'Thông báo' });
        expect(markAllNotificationsRead).toHaveBeenCalledOnce();
        expect(isOpen()).toBe(true);
    });

    it.each([
        ['cú bấm chuông lần nữa', () => fireEvent.click(bell())],
        ['vùng bên ngoài', () => fireEvent.mouseDown(document.body)],
        ['phím Esc', () => fireEvent.keyDown(window, { key: 'Escape', code: 'Escape', keyCode: 27 })],
        ['chuyển trang bằng menu', () => fireEvent.click(screen.getByText('Lớp học'))],
    ])('đóng bằng %s', async (_, close) => {
        serve([read]);
        renderBell();
        fireEvent.click(bell());
        await screen.findByText('10A1');
        expect(isOpen()).toBe(true);

        close();

        await waitFor(() => expect(isOpen()).toBe(false));
    });

    it('rung khi còn thông báo chưa đọc, đứng yên khi mở khung', async () => {
        serve([unread]);
        renderBell();
        await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' });
        expect(isRinging()).toBe(true);

        fireEvent.click(bell());

        expect(isRinging()).toBe(false);
    });

    it('rung đủ lượt thì đứng yên, có thêm thông báo mới lại rung', async () => {
        serve([unread]);
        const client = renderBell();
        await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' });

        // jsdom không có AnimationEvent nên React nghe tên sự kiện có tiền tố.
        fireEvent(bell().querySelector('.anticon-bell')!, new Event('webkitAnimationEnd', { bubbles: true }));
        expect(isRinging()).toBe(false);

        serve([unread, { ...unread, id: 3 }]);
        await client.invalidateQueries();
        await screen.findByRole('button', { name: 'Thông báo, 2 chưa đọc' });
        expect(isRinging()).toBe(true);
    });

    it('đã đọc hết thì đứng yên', async () => {
        serve([read]);
        renderBell();
        await waitFor(() => expect(getUnreadCount).toHaveBeenCalled());
        await screen.findByRole('button', { name: 'Thông báo' });
        expect(isRinging()).toBe(false);
    });

    it('chưa có thông báo thì nói khi nào sẽ có và ẩn nút đánh dấu', async () => {
        serve([]);
        renderBell();
        fireEvent.click(bell());

        expect(await screen.findByText('Chưa có thông báo nào')).toBeTruthy();
        expect(screen.getByText(/khi có bài mới kết thúc/)).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Đánh dấu đã đọc tất cả' })).toBeNull();
    });
});
