import { expect, test } from 'vitest';
import { runWhileVisible } from './stream';

function fakePage(state: DocumentVisibilityState) {
    const target = new EventTarget();
    const page = {
        visibilityState: state,
        addEventListener: target.addEventListener.bind(target),
        removeEventListener: target.removeEventListener.bind(target),
    };
    return {
        page: page as unknown as Document,
        show(next: DocumentVisibilityState) {
            page.visibilityState = next;
            target.dispatchEvent(new Event('visibilitychange'));
        },
    };
}

test('tab bị ẩn thì đóng stream, hiện lại thì mở stream mới', () => {
    const { page, show } = fakePage('visible');
    const signals: AbortSignal[] = [];
    runWhileVisible(page, (signal) => signals.push(signal));
    show('visible');
    expect(signals).toHaveLength(1);

    show('hidden');
    expect(signals[0]?.aborted).toBe(true);

    show('visible');
    expect(signals).toHaveLength(2);
    expect(signals[1]?.aborted).toBe(false);
});

test('mở trang ở tab nền thì chờ tới khi tab hiện', () => {
    const { page, show } = fakePage('hidden');
    let started = 0;
    runWhileVisible(page, () => started++);
    expect(started).toBe(0);
    show('visible');
    expect(started).toBe(1);
});

test('rời trang thì đóng stream và không mở lại nữa', () => {
    const { page, show } = fakePage('visible');
    const signals: AbortSignal[] = [];
    const stop = runWhileVisible(page, (signal) => signals.push(signal));
    stop();
    show('hidden');
    show('visible');
    expect(signals).toHaveLength(1);
    expect(signals[0]?.aborted).toBe(true);
});
