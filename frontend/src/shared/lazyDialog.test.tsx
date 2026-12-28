// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { lazyDialog } from './lazyDialog';

type Props = { name: string; onClose: () => void };

beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

function Hello({ name }: Props) {
    return <p>Chào {name}</p>;
}

test('chỉ tải khi mở, mở lại thì không tải nữa', async () => {
    const load = vi.fn(async () => Hello);
    const Dialog = lazyDialog<Props>(load);
    expect(load).not.toHaveBeenCalled();

    const view = render(<App><Dialog name="An" onClose={vi.fn()} /></App>);
    expect(await screen.findByText('Chào An')).toBeTruthy();
    view.unmount();

    render(<App><Dialog name="Bình" onClose={vi.fn()} /></App>);
    expect(screen.getByText('Chào Bình')).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(1);
});

test('tải lỗi thì báo và đóng, trang vẫn còn; mở lại là tải lại', async () => {
    const load = vi.fn<() => Promise<typeof Hello>>().mockRejectedValueOnce(new Error('mất mạng')).mockResolvedValue(Hello);
    const Dialog = lazyDialog<Props>(load);
    const onClose = vi.fn();

    const view = render(<App><p>Đề đang soạn</p><Dialog name="An" onClose={onClose} /></App>);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(screen.getByText('Đề đang soạn')).toBeTruthy();
    expect(await screen.findByText(/Không tải được phần này/)).toBeTruthy();
    view.unmount();

    render(<App><Dialog name="An" onClose={onClose} /></App>);
    expect(await screen.findByText('Chào An')).toBeTruthy();
});
