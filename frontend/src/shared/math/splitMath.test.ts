import { describe, expect, it } from 'vitest';
import { splitMath } from './splitMath';

describe('splitMath', () => {
    it('giữ nguyên text không có công thức', () => {
        expect(splitMath('Thủ đô của Việt Nam?')).toEqual([{ kind: 'text', value: 'Thủ đô của Việt Nam?' }]);
    });

    it('tách công thức trong dòng', () => {
        expect(splitMath('Giải $x^2 = 4$ nhé')).toEqual([
            { kind: 'text', value: 'Giải ' },
            { kind: 'math', value: 'x^2 = 4', display: false },
            { kind: 'text', value: ' nhé' },
        ]);
    });

    it('tách công thức đứng riêng', () => {
        expect(splitMath('Tính $$\\int_0^1 x\\,dx$$')).toEqual([
            { kind: 'text', value: 'Tính ' },
            { kind: 'math', value: '\\int_0^1 x\\,dx', display: true },
        ]);
    });

    it('công thức đứng riêng viết trên nhiều dòng', () => {
        expect(splitMath('$$\na+b\n$$')).toEqual([{ kind: 'math', value: '\na+b\n', display: true }]);
    });

    it('nhiều công thức liền nhau', () => {
        expect(splitMath('$a$$b$')).toEqual([
            { kind: 'math', value: 'a', display: false },
            { kind: 'math', value: 'b', display: false },
        ]);
    });

    it('\\$ là dấu đô la thật', () => {
        expect(splitMath('Giá \\$5 và \\$10')).toEqual([{ kind: 'text', value: 'Giá $5 và $10' }]);
    });

    it('\\$ bên trong công thức không đóng công thức', () => {
        expect(splitMath('$a\\$b$')).toEqual([{ kind: 'math', value: 'a\\$b', display: false }]);
    });

    it('dấu $ không có dấu đóng thì là chữ', () => {
        expect(splitMath('Giá 5$ một cái')).toEqual([{ kind: 'text', value: 'Giá 5$ một cái' }]);
    });

    it('công thức rỗng thì là chữ', () => {
        expect(splitMath('a $ $ b')).toEqual([{ kind: 'text', value: 'a $ $ b' }]);
    });
});
