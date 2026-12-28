// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Ticking } from './Ticking';

beforeEach(() => {
    vi.useFakeTimers({ now: 0 });
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

test('mỗi giây chữ tự đổi mà phần chứa nó không vẽ lại; gỡ hết thì ngừng nhịp', () => {
    const parent = vi.fn();
    function Page() {
        parent();
        return (
            <>
                <p>Giây <Ticking read={(now) => String(now / 1000)} /></p>
                <p>Phút <Ticking read={(now) => String(Math.floor(now / 60_000))} /></p>
            </>
        );
    }
    const view = render(<Page />);
    act(() => vi.advanceTimersByTime(3000));

    expect(screen.getByText('Giây 3')).toBeTruthy();
    expect(screen.getByText('Phút 0')).toBeTruthy();
    expect(parent).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(1);

    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
});
