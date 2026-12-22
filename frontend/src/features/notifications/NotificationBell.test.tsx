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

function renderRow() {
    render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <MemoryRouter initialEntries={['/teacher/exams']}>
                <NotificationBell variant="row" />
                <Link to="/teacher/classrooms">Lớp học</Link>
                <CurrentPath />
            </MemoryRouter>
        </QueryClientProvider>,
    );
}

/** Dòng "Thông báo" ở thanh bên. */
const row = () => screen.getByRole('button', { name: /^Thông báo/ });
const isOpen = () => row().getAttribute('aria-expanded') === 'true';
const path = () => screen.getByRole('status').textContent;

describe('NotificationBell ở thanh bên', () => {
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
        renderRow();
        await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' });
        expect(listNotifications).not.toHaveBeenCalled();

        fireEvent.click(row());

        expect(await screen.findByText('Kiểm tra Toán 10')).toBeTruthy();
        expect(screen.getAllByRole('img', { name: 'Chưa đọc' })).toHaveLength(1);
    });

    it('bấm thông báo chưa đọc thì đánh dấu đã đọc, mở trang liên quan và đóng bảng', async () => {
        serve([unread, read]);
        renderRow();
        fireEvent.click(row());

        fireEvent.click(await screen.findByText('Kiểm tra Toán 10'));

        expect(path()).toBe('/teacher/sessions/7');
        expect(isOpen()).toBe(false);
        await waitFor(() => expect(vi.mocked(markNotificationRead).mock.calls[0]?.[0]).toBe(1));
    });

    it('bấm thông báo đã đọc thì chỉ mở trang', async () => {
        serve([read]);
        renderRow();
        fireEvent.click(row());

        fireEvent.click(await screen.findByText('10A1'));

        expect(path()).toBe('/teacher/classrooms/3');
        expect(markNotificationRead).not.toHaveBeenCalled();
    });

    it('đánh dấu đã đọc tất cả thì tải lại số chưa đọc và giữ bảng mở', async () => {
        serve([unread]);
        renderRow();
        await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' });
        fireEvent.click(row());
        const button = await screen.findByRole('button', { name: 'Đánh dấu đã đọc tất cả' });
        serve([{ ...unread, read: true }]);

        fireEvent.click(button);

        await screen.findByRole('button', { name: 'Thông báo' });
        expect(markAllNotificationsRead).toHaveBeenCalledOnce();
        expect(isOpen()).toBe(true);
    });

    it.each([
        ['nút Đóng', () => fireEvent.click(screen.getByRole('button', { name: 'Đóng' }))],
        ['vùng bên ngoài', () => fireEvent.click(document.querySelector('.ant-drawer-mask')!)],
        ['phím Esc', () => fireEvent.keyDown(window, { key: 'Escape', code: 'Escape', keyCode: 27 })],
        ['chuyển trang bằng menu', () => fireEvent.click(screen.getByText('Lớp học'))],
    ])('đóng bằng %s', async (_, close) => {
        serve([read]);
        renderRow();
        fireEvent.click(row());
        await screen.findByText('10A1');
        expect(isOpen()).toBe(true);

        close();

        await waitFor(() => expect(isOpen()).toBe(false));
    });

    it('chưa có thông báo thì nói khi nào sẽ có và ẩn nút đánh dấu', async () => {
        serve([]);
        renderRow();
        fireEvent.click(row());

        expect(await screen.findByText('Chưa có thông báo nào')).toBeTruthy();
        expect(screen.getByText(/khi có bài mới kết thúc/)).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Đánh dấu đã đọc tất cả' })).toBeNull();
    });
});
