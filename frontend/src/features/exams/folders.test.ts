import { describe, expect, it } from 'vitest';
import {
    canMoveFolder,
    childrenOf,
    depthOf,
    heightOf,
    pathLabel,
    selfAndDescendants,
    totalExamCount,
    type ExamFolder,
} from './folders';

// Khối 10 (1) › 10A1 (2) › Học kỳ 1 (3); Khối 10 › Lớp 2 (5); Khối 11 (4)
const folders: ExamFolder[] = [
    { id: 1, parentId: null, name: 'Khối 10', examCount: 1 },
    { id: 2, parentId: 1, name: '10A1', examCount: 2 },
    { id: 3, parentId: 2, name: 'Học kỳ 1', examCount: 3 },
    { id: 4, parentId: null, name: 'Khối 11', examCount: 0 },
    { id: 5, parentId: 1, name: 'Lớp 2', examCount: 0 },
];

describe('cây thư mục', () => {
    it('xếp thư mục con theo tên, số so như số', () => {
        expect(childrenOf(folders, null).map((f) => f.name)).toEqual(['Khối 10', 'Khối 11']);
        expect(childrenOf(folders, 1).map((f) => f.name)).toEqual(['10A1', 'Lớp 2']);
    });

    it('ghi đường dẫn và cấp', () => {
        expect(pathLabel(folders, 3)).toBe('Khối 10 › 10A1 › Học kỳ 1');
        expect(pathLabel(folders, 99)).toBe('');
        expect(depthOf(folders, null)).toBe(0);
        expect(depthOf(folders, 3)).toBe(3);
        expect(heightOf(folders, 1)).toBe(3);
        expect(heightOf(folders, 4)).toBe(1);
    });

    it('gom thư mục con và cộng số đề', () => {
        expect([...selfAndDescendants(folders, 1)].sort()).toEqual([1, 2, 3, 5]);
        expect(totalExamCount(folders, 1)).toBe(6);
        expect(totalExamCount(folders, 3)).toBe(3);
    });

    it('không cho chuyển vào chính nó, thư mục con, hoặc quá 5 cấp', () => {
        expect(canMoveFolder(folders, 1, 1)).toBe(false);
        expect(canMoveFolder(folders, 1, 3)).toBe(false);
        expect(canMoveFolder(folders, 1, 4)).toBe(true);
        expect(canMoveFolder(folders, 3, null)).toBe(true);
        const deep: ExamFolder[] = [
            ...folders,
            { id: 6, parentId: 3, name: 'Chương 1', examCount: 0 },
            { id: 7, parentId: 6, name: 'Bài 1', examCount: 0 },
        ];
        // Khối 10 cao 5 cấp: vào Khối 11 thành 6 cấp. Khối 11 vào "Bài 1" (cấp 5) cũng thành 6 cấp.
        expect(canMoveFolder(deep, 1, 4)).toBe(false);
        expect(canMoveFolder(deep, 4, 6)).toBe(true);
        expect(canMoveFolder(deep, 4, 7)).toBe(false);
    });
});
