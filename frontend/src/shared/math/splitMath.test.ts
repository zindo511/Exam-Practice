import { describe, expect, it } from 'vitest';
import { splitMath, splitMathLines } from './splitMath';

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

describe('chữ đậm **...**', () => {
    it('in đậm một vài từ, kể cả khi đứng cạnh công thức', () => {
        expect(splitMath('Điểm $O(0;0)$ **không** thuộc')).toEqual([
            { kind: 'text', value: 'Điểm ' },
            { kind: 'math', value: 'O(0;0)', display: false },
            { kind: 'text', value: ' ' },
            { kind: 'text', value: 'không', bold: true },
            { kind: 'text', value: ' thuộc' },
        ]);
    });

    it('phần đậm có thể chứa công thức', () => {
        expect(splitMath('**Cho $x$** và **$y$**')).toEqual([
            { kind: 'text', value: 'Cho ', bold: true },
            { kind: 'math', value: 'x', display: false, bold: true },
            { kind: 'text', value: ' và ' },
            { kind: 'math', value: 'y', display: false, bold: true },
        ]);
    });

    it('dấu lẻ, dấu đứng rời, dấu rỗng và dấu khác dòng giữ nguyên là chữ', () => {
        for (const text of ['a **b', '2 ** 3 ** 4', '****', 'a **b\nc** d', 'ghi chú**']) {
            expect(splitMath(text)).toEqual([{ kind: 'text', value: text }]);
        }
    });

    it('không đụng tới ** trong công thức', () => {
        expect(splitMath('$a**b**c$')).toEqual([{ kind: 'math', value: 'a**b**c', display: false }]);
    });

    it('giữ chữ đậm khi tách dòng lời giải', () => {
        expect(splitMathLines('Dòng 1\n**Vậy** x')).toEqual([
            [{ kind: 'text', value: 'Dòng 1' }],
            [{ kind: 'text', value: 'Vậy', bold: true }, { kind: 'text', value: ' x' }],
        ]);
    });
});

describe('splitMathLines', () => {
    it('giữ một dòng cho text và công thức trên cùng dòng', () => {
        expect(splitMathLines('Giá trị là $x = 5$.')).toEqual([
            [
                { kind: 'text', value: 'Giá trị là ' },
                { kind: 'math', value: 'x = 5', display: false },
                { kind: 'text', value: '.' },
            ],
        ]);
    });

    it('tách từng bước lời giải theo ký tự xuống dòng', () => {
        expect(splitMathLines('$(x+1)=2$\n$\\Rightarrow x=1$\nVậy $x=1$.')).toEqual([
            [{ kind: 'math', value: '(x+1)=2', display: false }],
            [{ kind: 'math', value: '\\Rightarrow x=1', display: false }],
            [
                { kind: 'text', value: 'Vậy ' },
                { kind: 'math', value: 'x=1', display: false },
                { kind: 'text', value: '.' },
            ],
        ]);
    });

    it('không cắt giữa khối công thức $$...$$ nhiều dòng', () => {
        expect(splitMathLines('Bước 1:\n$$\na+b\n$$\nXong')).toEqual([
            [{ kind: 'text', value: 'Bước 1:' }],
            [{ kind: 'math', value: '\na+b\n', display: true }],
            [{ kind: 'text', value: 'Xong' }],
        ]);
    });

    it('bỏ qua dòng trống và xử lý CRLF', () => {
        expect(splitMathLines('Dòng 1\r\n\r\n   \nDòng 2')).toEqual([
            [{ kind: 'text', value: 'Dòng 1' }],
            [{ kind: 'text', value: 'Dòng 2' }],
        ]);
    });
});

describe('khối code', () => {
    it('giữ nguyên thụt dòng, dòng trống, $ và **', () => {
        const code = 'def f(x):\n    a = "$x$"\n\n    return x ** 2 ** 3';
        expect(splitMath(`Kết quả của **đoạn** sau?\n\`\`\`python\n${code}\n\`\`\`\nBiết $x = 1$`)).toEqual([
            { kind: 'text', value: 'Kết quả của ' },
            { kind: 'text', value: 'đoạn', bold: true },
            { kind: 'text', value: ' sau?' },
            { kind: 'code', value: code },
            { kind: 'text', value: 'Biết ' },
            { kind: 'math', value: 'x = 1', display: false },
        ]);
    });

    it('nhiều khối, khối đứng một mình, khối rỗng', () => {
        expect(splitMath('```\na\n```\n```\nb\n```')).toEqual([{ kind: 'code', value: 'a' }, { kind: 'code', value: 'b' }]);
        expect(splitMath('```\n```')).toEqual([{ kind: 'code', value: '' }]);
    });

    it('thiếu dòng đóng thì là chữ', () => {
        expect(splitMath('```\na')).toEqual([{ kind: 'text', value: '```\na' }]);
    });

    it('trong lời giải, khối code là một dòng riêng không bị tách', () => {
        expect(splitMathLines('Xét:\n```\na\n\n  b\n```\nXong')).toEqual([
            [{ kind: 'text', value: 'Xét:' }],
            [{ kind: 'code', value: 'a\n\n  b' }],
            [{ kind: 'text', value: 'Xong' }],
        ]);
    });
});

describe('code trong dòng', () => {
    it('đứng cạnh công thức, giữ nguyên $ và ** bên trong', () => {
        expect(splitMath('`i = 1` có $9 > 7$ $\\Rightarrow$ `a ** b ** $c$`.')).toEqual([
            { kind: 'inlineCode', value: 'i = 1' },
            { kind: 'text', value: ' có ' },
            { kind: 'math', value: '9 > 7', display: false },
            { kind: 'text', value: ' ' },
            { kind: 'math', value: '\\Rightarrow', display: false },
            { kind: 'text', value: ' ' },
            { kind: 'inlineCode', value: 'a ** b ** $c$' },
            { kind: 'text', value: '.' },
        ]);
    });

    it('nằm trong chữ đậm', () => {
        expect(splitMath('**dùng `zip`**')).toEqual([
            { kind: 'text', value: 'dùng ', bold: true },
            { kind: 'inlineCode', value: 'zip', bold: true },
        ]);
    });

    it('dấu lẻ, khác dòng hoặc rỗng thì là chữ', () => {
        for (const text of ['a ` b', 'a `b\nc` d', 'a `` b', 'a ` ` b']) {
            expect(splitMath(text)).toEqual([{ kind: 'text', value: text }]);
        }
    });

    it('không làm vỡ dòng của lời giải', () => {
        expect(splitMathLines('- `a`: x\n- `b`')).toEqual([
            [{ kind: 'text', value: '- ' }, { kind: 'inlineCode', value: 'a' }, { kind: 'text', value: ': x' }],
            [{ kind: 'text', value: '- ' }, { kind: 'inlineCode', value: 'b' }],
        ]);
    });
});
