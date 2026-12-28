// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DateTimeInput } from './DateTimeInput';

// jsdom không có ResizeObserver, mà khung lịch của Ant Design cần để canh vị trí.
vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
});

function type(text: string) {
    const input = screen.getByRole('textbox');
    fireEvent.mouseDown(input);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: text } });
    fireEvent.blur(input);
}

describe('DateTimeInput', () => {
    afterEach(cleanup);

    it('hiện 24 giờ và ngày/tháng/năm', () => {
        render(<DateTimeInput value="2026-12-08T16:15" />);
        expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('16:15 08/12/2026');
    });

    it.each(['07:05 03/12/2026', '7:05 3/12/2026'])('gõ "%s" rồi rời ô là nhận, không cần bấm OK', async (text) => {
        const onChange = vi.fn();
        render(<DateTimeInput value="2026-12-08T16:15" onChange={onChange} />);
        type(text);
        await waitFor(() => expect(onChange).toHaveBeenLastCalledWith('2026-12-03T07:05'));
    });

    it('gõ sai thì giữ giờ cũ', async () => {
        const onChange = vi.fn();
        render(<DateTimeInput value="2026-12-08T16:15" onChange={onChange} />);
        type('25:99 40/13/2026');
        await waitFor(() => expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('16:15 08/12/2026'));
        expect(onChange).not.toHaveBeenCalled();
    });
});
