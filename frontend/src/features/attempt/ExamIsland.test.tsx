// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ExamIsland } from './ExamIsland';
import { islandStatus } from './islandStatus';

const base = {
    remaining: 600_000, lowTime: false, submitFailed: false, failedCount: 0, savingCount: 0, hasAnswers: true, disabled: false,
};

function Island(props: Partial<typeof base>) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <ExamIsland {...base} {...props} open={open} onOpenChange={setOpen}>
                <button type="button" onClick={() => setOpen(false)}>Câu 1</button>
            </ExamIsland>
            <button type="button">Bên ngoài</button>
        </>
    );
}

const pill = () => screen.getByRole('button', { name: 'Tình trạng bài làm' });
const inside = () => screen.queryByRole('button', { name: 'Câu 1' });
const status = () => screen.getByRole('status').textContent;

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

it('bấm thì nở ra, Esc hoặc chọn câu thì thu lại và trả focus về viên', () => {
    render(<Island />);
    expect(pill().getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(pill());
    expect(pill().getAttribute('aria-expanded')).toBe('true');
    act(() => inside()!.focus());
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(inside()).toBeNull();
    expect(document.activeElement).toBe(pill());

    fireEvent.click(pill());
    act(() => inside()!.focus());
    fireEvent.click(inside()!);
    expect(document.activeElement).toBe(pill());
});

it('bấm hoặc Tab ra ngoài thì thu lại, không giành focus', () => {
    render(<Island />);
    fireEvent.click(pill());
    fireEvent.pointerDown(screen.getByText('Bên ngoài'));
    expect(inside()).toBeNull();

    fireEvent.click(pill());
    act(() => screen.getByText('Bên ngoài').focus());
    expect(inside()).toBeNull();
    expect(document.activeElement).toBe(screen.getByText('Bên ngoài'));
});

it('đề đang bị che thì không mở được', () => {
    render(<Island disabled />);
    fireEvent.click(pill());
    expect(inside()).toBeNull();
});

it('lưu nhanh thì chữ không nháy, lưu lâu mới báo đang lưu', () => {
    const view = render(<Island savingCount={2} />);
    act(() => vi.advanceTimersByTime(500));
    expect(status()).toBe('Đã lưu');
    act(() => vi.advanceTimersByTime(600));
    expect(status()).toBe('Đang lưu 2 câu');
    view.rerender(<Island savingCount={0} />);
    expect(status()).toBe('Đã lưu');
});

it('mất mạng thì báo ngay, có mạng thì hết', () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    render(<Island />);
    expect(status()).toBe('Mất mạng');
    online.mockReturnValue(true);
    act(() => void window.dispatchEvent(new Event('online')));
    expect(status()).toBe('Đã lưu');
});

it('còn ít giờ thì đồng hồ đổi cả icon, chữ trạng thái lưu giữ nguyên', () => {
    const view = render(<Island />);
    expect(view.container.querySelector('.anticon-alert')).toBeNull();
    view.rerender(<Island lowTime />);
    expect(view.container.querySelector('.anticon-alert')).not.toBeNull();
    expect(status()).toBe('Đã lưu');
});

it('trạng thái lưu chỉ đổi màu khi chưa lưu hoặc chưa nộp được', () => {
    const input = { timeUp: false, submitFailed: false, online: true, failedCount: 0, savingCount: 0, hasAnswers: false };
    expect(islandStatus(input)).toEqual({ text: 'Tự động lưu', tone: 'normal' });
    expect(islandStatus({ ...input, savingCount: 1 }).tone).toBe('normal');
    expect(islandStatus({ ...input, failedCount: 2 })).toEqual({ text: 'Chưa lưu 2 câu', tone: 'danger' });
    expect(islandStatus({ ...input, timeUp: true }).tone).toBe('normal');
    expect(islandStatus({ ...input, timeUp: true, submitFailed: true }).tone).toBe('danger');
});
