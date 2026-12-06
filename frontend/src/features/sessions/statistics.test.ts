import { expect, test } from 'vitest';
import { barHeights, bucketLabels, correctPercent } from './statistics';

test('khoảng điểm chia thang của kỳ thi thành 10 phần bằng nhau', () => {
    expect(bucketLabels(10)).toEqual(['0–1', '1–2', '2–3', '3–4', '4–5', '5–6', '6–7', '7–8', '8–9', '9–10']);
    expect(bucketLabels(100)[9]).toBe('90–100');
    expect(bucketLabels(15)[0]).toBe('0–1,5');
});

test('tỉ lệ đúng làm tròn tới phần trăm, chưa ai có điểm thì rỗng', () => {
    expect(correctPercent(1, 3)).toBe(33);
    expect(correctPercent(2, 3)).toBe(67);
    expect(correctPercent(0, 0)).toBeNull();
});

test('cột cao nhất là 100%, không ai có điểm thì mọi cột bằng 0', () => {
    expect(barHeights([1, 4, 0, 2])).toEqual([25, 100, 0, 50]);
    expect(barHeights([0, 0])).toEqual([0, 0]);
});
