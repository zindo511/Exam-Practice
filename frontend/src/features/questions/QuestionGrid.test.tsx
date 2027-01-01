// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { splitParts } from './examParts';
import { QuestionGrid, type GridState } from './QuestionGrid';

afterEach(cleanup);

const cell = (number: number, state: GridState, extra = {}) => ({ key: number, number, state, label: `Câu ${number}`, ...extra });

const icon = (name: string) => screen.getByRole('button', { name }).querySelector('[data-icon]')?.getAttribute('data-icon');

it('mỗi kết quả có một dấu riêng, không chỉ khác nhau về màu', () => {
    const states = ['correct', 'partial', 'wrong', 'blank', 'voided'] as const;
    render(<QuestionGrid cells={states.map((state, i) => cell(i + 1, state))} legend={[]} onSelect={() => {}} />);

    const icons = states.map((_, i) => icon(`Câu ${i + 1}`));
    expect(icons).not.toContain(undefined);
    expect(new Set(icons).size).toBe(states.length);
});

it('bấm ô thì báo đúng vị trí; câu đang xem và cắm cờ được đánh dấu', () => {
    const onSelect = vi.fn();
    render(
        <QuestionGrid
            cells={[cell(1, 'empty', { flagged: true }), cell(2, 'answered', { current: true })]}
            legend={[{ mark: 'flag', text: 'Đánh dấu xem lại' }]}
            onSelect={onSelect}
        />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Câu 2' }));
    expect(onSelect).toHaveBeenCalledWith(1);
    expect(icon('Câu 1')).toBe('flag');
    expect(screen.getByRole('button', { name: 'Câu 2' }).getAttribute('aria-current')).toBe('true');
    expect(screen.getByText('Đánh dấu xem lại')).toBeTruthy();
});

it('đề nhiều phần thì có nhãn phần, đề một phần thì không', () => {
    const cells = [cell(1, 'empty'), cell(2, 'empty')];
    const mixed = splitParts([{ type: 'SINGLE_CHOICE' as const }, { type: 'TRUE_FALSE' as const }]);
    const view = render(<QuestionGrid cells={cells} parts={mixed} legend={[]} onSelect={() => {}} />);
    expect(screen.getByText('Phần II')).toBeTruthy();

    view.rerender(<QuestionGrid cells={cells} parts={mixed.slice(0, 1)} legend={[]} onSelect={() => {}} />);
    expect(screen.queryByText('Phần I')).toBeNull();
});
