// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { expect, test } from 'vitest';
import { usePage } from './usePage';

test('đổi bộ lọc thì về trang đầu ngay, không có lần render nào giữ trang cũ với bộ lọc mới', () => {
    const seen: string[] = [];
    const { result, rerender } = renderHook(({ filter }) => {
        const state = usePage(filter);
        seen.push(`${filter}:${state[0]}`);
        return state;
    }, { initialProps: { filter: 'ALL' } });

    act(() => result.current[1](2));
    expect(result.current[0]).toBe(2);

    rerender({ filter: 'OPEN' });
    expect(result.current[0]).toBe(0);
    expect(seen).not.toContain('OPEN:2');

    // Quay lại bộ lọc trước cũng bắt đầu từ trang đầu.
    rerender({ filter: 'ALL' });
    expect(result.current[0]).toBe(0);
});
