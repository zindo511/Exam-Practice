import { expect, test } from 'vitest';
import { scoreLevel, scorePercent } from './scoreLevel';

test('mức điểm theo tỉ lệ trên thang điểm', () => {
    expect(scoreLevel(8, 10)).toBe('high');
    expect(scoreLevel(16, 20)).toBe('high');
    expect(scoreLevel(5, 10)).toBe('mid');
    expect(scoreLevel(4.99, 10)).toBe('low');
    expect(scoreLevel(0, 10)).toBe('low');
});

test('phần trăm làm tròn và giữ trong 0–100', () => {
    expect(scorePercent(1.11, 10)).toBe(11);
    expect(scorePercent(10, 10)).toBe(100);
    expect(scorePercent(3, 0)).toBe(0);
});
