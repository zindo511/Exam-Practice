import { expect, test } from 'vitest';
import { blankOptionErrors, parseDifficulty, parseQuestions } from './parseQuestions';

test('tách nhiều câu cách nhau bằng dòng trống', () => {
    const result = parseQuestions([
        'Câu 1: Đạo hàm của sin x là',
        'A. −sin x',
        'B. −cos x',
        'C. cos x',
        'D. tan x',
        'Đáp án: C',
        '',
        '',
        'Câu 2. 2 + 18 bằng bao nhiêu?',
        'A. 20',
        'B. 21',
        'Đáp án: A',
    ].join('\n'));

    expect(result).toEqual([
        {
            line: 1,
            type: 'SINGLE_CHOICE',
            content: 'Đạo hàm của sin x là',
            options: ['−sin x', '−cos x', 'cos x', 'tan x'],
            correctOption: 2,
            correctOptions: null,
            correctFlags: null,
            acceptedAnswers: [],
            explanation: null,
            difficulty: null,
            errors: [],
        },
        {
            line: 9,
            type: 'SINGLE_CHOICE',
            content: '2 + 18 bằng bao nhiêu?',
            options: ['20', '21'],
            correctOption: 0,
            correctOptions: null,
            correctFlags: null,
            acceptedAnswers: [],
            explanation: null,
            difficulty: null,
            errors: [],
        },
    ]);
});

test('chấp nhận nhiều kiểu viết tiền tố, lựa chọn và đáp án', () => {
    const [question] = parseQuestions('3) Thủ đô của Việt Nam?\na) Huế\nb) Hà Nội\nđa: b');
    expect(question).toMatchObject({ content: 'Thủ đô của Việt Nam?', options: ['Huế', 'Hà Nội'], correctOption: 1, errors: [] });

    const [noPrefix] = parseQuestions('Không có số câu\nA. Có\nB. Không\nĐÁP ÁN: A.');
    expect(noPrefix).toMatchObject({ content: 'Không có số câu', correctOption: 0, errors: [] });
});

test('ba cách ghi đầu câu trộn trong một lần dán: "Câu 1:", "1." và không ghi số', () => {
    const result = parseQuestions([
        'Câu 1: Thủ đô của Việt Nam?\nA. Huế\nB. Hà Nội\nĐáp án: B',
        '2. Thủ đô của Pháp?\nA. Paris\nB. Lyon\nĐáp án: A',
        'Thủ đô của Nhật?\nA. Osaka\nB. Tokyo\nĐáp án: B',
    ].join('\n\n'));

    expect(result.map((question) => question.content)).toEqual([
        'Thủ đô của Việt Nam?',
        'Thủ đô của Pháp?',
        'Thủ đô của Nhật?',
    ]);
    expect(result.every((question) => question.errors.length === 0)).toBe(true);
});

test('chỉ cắt số câu, không cắt số nằm trong nội dung', () => {
    const contents = parseQuestions([
        '3.14 có phải số pi không?\nA. Có\nB. Không\nĐáp án: A',
        '1. Thủ đô của Việt Nam?\nA. Huế\nB. Hà Nội\nĐáp án: B',
        'Câu 2:3.14 là số gì?\nA. Pi\nB. E\nĐáp án: A',
        '2 + 18 bằng bao nhiêu?\nA. 20\nB. 21\nĐáp án: A',
    ].join('\n\n')).map((question) => question.content);

    expect(contents).toEqual([
        '3.14 có phải số pi không?',
        'Thủ đô của Việt Nam?',
        '3.14 là số gì?',
        '2 + 18 bằng bao nhiêu?',
    ]);
});

test('nội dung nhiều dòng và lựa chọn bị xuống dòng', () => {
    const [question] = parseQuestions([
        'Câu 1: Cho đoạn văn sau.',
        'Chọn ý đúng nhất.',
        'A. Ý thứ nhất rất dài',
        'được nối tiếp ở dòng sau',
        'B. Ý thứ hai',
        'Đáp án: A',
    ].join('\r\n'));

    expect(question).toMatchObject({
        content: 'Cho đoạn văn sau.\nChọn ý đúng nhất.',
        options: ['Ý thứ nhất rất dài được nối tiếp ở dòng sau', 'Ý thứ hai'],
        errors: [],
    });
});

test('báo thiếu đáp án và đáp án không có trong lựa chọn', () => {
    const [missing, outOfRange] = parseQuestions('Câu hỏi\nA. 1\nB. 2\n\nCâu hỏi khác\nA. 1\nB. 2\nĐáp án: D');

    expect(missing!.errors).toEqual(['Thiếu dòng "Đáp án: …".']);
    expect(missing!.correctOption).toBeNull();
    expect(outOfRange!.errors).toEqual(['Đáp án D không có trong các lựa chọn.']);
});

test('báo ít lựa chọn, sai thứ tự và nội dung sau dòng đáp án', () => {
    const [few] = parseQuestions('Câu hỏi\nA. 1\nĐáp án: A');
    expect(few!.errors).toContain('Cần ít nhất 2 lựa chọn (A., B., …).');

    const [wrongOrder] = parseQuestions('Câu hỏi\nA. 1\nC. 2\nĐáp án: A');
    expect(wrongOrder!.errors[0]).toContain('cần B nhưng gặp C');

    const [after] = parseQuestions('Câu hỏi\nA. 1\nB. 2\nĐáp án: A\nGiải thích thêm');
    expect(after!.errors).toEqual(['Dòng 5: không được có nội dung sau dòng Đáp án.']);
});

test('báo thiếu nội dung khi khối chỉ có lựa chọn', () => {
    const [question] = parseQuestions('1.\nA. 1\nB. 2\nĐáp án: A');
    expect(question!.errors).toContain('Thiếu nội dung câu hỏi.');
});

test('text rỗng thì không có câu nào', () => {
    expect(parseQuestions('  \n\n  ')).toEqual([]);
});

test('giữ nguyên công thức LaTeX, kể cả công thức đứng riêng nhiều dòng', () => {
    const [question] = parseQuestions([
        'Câu 1: Nghiệm của hệ',
        '$$',
        '\\begin{cases} x + y = 3 \\\\ x - y = 1 \\end{cases}',
        '$$',
        'A. $x = 2, y = 1$',
        'B. $x = \\frac{1}{2}$',
        'Đáp án: A',
    ].join('\n'));
    expect(question).toMatchObject({
        content: 'Nghiệm của hệ\n$$\n\\begin{cases} x + y = 3 \\\\ x - y = 1 \\end{cases}\n$$',
        options: ['$x = 2, y = 1$', '$x = \\frac{1}{2}$'],
        correctOption: 0,
        errors: [],
    });
});

test('đáp án nhiều chữ cái là câu nhiều đáp án (ADR-0033)', () => {
    const options = 'A. 2\nB. 4\nC. 7\nD. 9';
    const [commas, spaces, joined, repeated] = parseQuestions([
        `Số nguyên tố?\n${options}\nĐáp án: C, A`,
        `Số nguyên tố?\n${options}\nĐA: a c`,
        `Số nguyên tố?\n${options}\nĐáp án: AC.`,
        `Số nguyên tố?\n${options}\nĐáp án: A, A`,
    ].join('\n\n'));
    for (const question of [commas, spaces, joined]) {
        expect(question).toMatchObject({ type: 'MULTIPLE_CHOICE', correctOption: null, correctOptions: [0, 2], errors: [] });
    }
    expect(repeated).toMatchObject({ type: 'SINGLE_CHOICE', correctOption: 0, correctOptions: null, errors: [] });
});

test('câu nhiều đáp án báo lỗi khi có chữ cái ngoài các lựa chọn', () => {
    const [question] = parseQuestions('Số chẵn?\nA. 2\nB. 3\nĐáp án: A, C');
    expect(question!.errors).toEqual(['Đáp án A, C không có trong các lựa chọn.']);
    expect(question!.correctOptions).toBeNull();
});

test('đáp án Đ / S là câu đúng sai với 4 ý (ADR-0034)', () => {
    const statements = 'a) $f(1) = 1$\nb) Đồng biến\nc) Hàm chẵn\nd) Không âm';
    const [spaces, commas, joined, words] = parseQuestions([
        `Câu 1: Cho hàm số $f(x) = x^2$.\n${statements}\nĐáp án: Đ S Đ Đ`,
        `Cho hàm số.\n${statements}\nĐA: đ, s, đ, đ.`,
        `Cho hàm số.\n${statements}\nĐáp án: ĐSĐĐ`,
        `Cho hàm số.\n${statements}\nĐáp án: Đúng Sai Đúng Đúng`,
    ].join('\n\n'));
    expect(spaces).toEqual({
        line: 1,
        type: 'TRUE_FALSE',
        content: 'Cho hàm số $f(x) = x^2$.',
        options: ['$f(1) = 1$', 'Đồng biến', 'Hàm chẵn', 'Không âm'],
        correctOption: null,
        correctOptions: null,
        correctFlags: [true, false, true, true],
        acceptedAnswers: [],
        explanation: null,
        difficulty: null,
        errors: [],
    });
    for (const question of [commas, joined, words]) {
        expect(question).toMatchObject({ type: 'TRUE_FALSE', correctFlags: [true, false, true, true], errors: [] });
    }
});

test('câu đúng sai báo lỗi khi không đủ 4 ý hoặc 4 chữ Đ / S', () => {
    const [threeStatements, threeFlags] = parseQuestions([
        'Cho hàm số.\na) Một\nb) Hai\nc) Ba\nĐáp án: Đ S Đ',
        'Cho hàm số.\na) Một\nb) Hai\nc) Ba\nd) Bốn\nĐáp án: Đ S Đ',
    ].join('\n\n'));
    expect(threeStatements!.errors).toEqual([
        'Câu đúng sai cần đúng 4 ý a), b), c), d).',
        'Đáp án Đ S Đ phải có đúng 4 chữ Đ hoặc S.',
    ]);
    expect(threeFlags).toMatchObject({ type: 'TRUE_FALSE', correctFlags: null });
    expect(threeFlags!.errors).toEqual(['Đáp án Đ S Đ phải có đúng 4 chữ Đ hoặc S.']);
});

test('khối không có lựa chọn là câu trả lời ngắn, nhiều đáp án cách nhau bằng |', () => {
    const [question] = parseQuestions('Câu 3: Thủ đô của Việt Nam?\nĐáp án: Hà Nội |  Ha Noi | ');
    expect(question).toEqual({
        line: 1,
        type: 'SHORT_ANSWER',
        content: 'Thủ đô của Việt Nam?',
        options: [],
        correctOption: null,
        correctOptions: null,
        correctFlags: null,
        acceptedAnswers: ['Hà Nội', 'Ha Noi'],
        explanation: null,
        difficulty: null,
        errors: [],
    });
});

test('đáp án của câu trả lời ngắn giữ dấu phẩy và chữ cái đơn', () => {
    const [decimal, letter] = parseQuestions('1/2 viết thành số thập phân?\nĐA: 0,5 | 0.5\n\nChữ cái đầu bảng chữ cái?\nĐáp án: A');
    expect(decimal).toMatchObject({ type: 'SHORT_ANSWER', acceptedAnswers: ['0,5', '0.5'], errors: [] });
    expect(letter).toMatchObject({ type: 'SHORT_ANSWER', acceptedAnswers: ['A'], errors: [] });
});

test('dòng nội dung bắt đầu bằng "Đa" không bị đọc thành đáp án', () => {
    const [question] = parseQuestions('Câu hỏi về sinh học\nĐa dạng sinh học là gì?\nĐáp án: sự phong phú của sự sống');
    expect(question).toMatchObject({
        content: 'Câu hỏi về sinh học\nĐa dạng sinh học là gì?',
        acceptedAnswers: ['sự phong phú của sự sống'],
        errors: [],
    });
});

test('câu trả lời ngắn báo thiếu đáp án và quá 10 đáp án', () => {
    const [empty, many] = parseQuestions([
        'Câu trống?\nĐáp án: | ',
        'Câu nhiều?\nĐáp án: ' + Array.from({ length: 11 }, (_, i) => String(i)).join(' | '),
    ].join('\n\n'));
    expect(empty!.errors).toEqual(['Thiếu đáp án sau "Đáp án:".']);
    expect(many!.errors).toEqual(['Tối đa 10 đáp án.']);
});

test('đọc dòng Lời giải / Giải thích nhiều dòng sau dòng Đáp án', () => {
    const [choice, short] = parseQuestions([
        'Câu 1: Đạo hàm của $x^2$ là',
        'A. $x$',
        'B. $2x$',
        'Đáp án: B',
        'Lời giải: Áp dụng $(x^n)\' = n x^{n-1}$',
        'với $n = 2$ ta được $2x$.',
        '',
        'Câu 2: Thủ đô Việt Nam?',
        'Đáp án: Hà Nội',
        'Giải thích: Hà Nội là thủ đô của nước CHXHCN Việt Nam.',
    ].join('\n'));

    expect(choice).toMatchObject({
        correctOption: 1,
        explanation: 'Áp dụng $(x^n)\' = n x^{n-1}$\nvới $n = 2$ ta được $2x$.',
        errors: [],
    });
    expect(short).toMatchObject({
        acceptedAnswers: ['Hà Nội'],
        explanation: 'Hà Nội là thủ đô của nước CHXHCN Việt Nam.',
        errors: [],
    });
});

test('dòng Mức độ sau đáp án, trước hoặc sau lời giải (ADR-0035)', () => {
    const [before, after, none] = parseQuestions([
        'Câu 1: Hai cộng hai?\nA. 3\nB. 4\nĐáp án: B\nMức độ: Biết\nLời giải: Đếm.',
        'Câu 2: Thủ đô?\nĐáp án: Hà Nội\nLời giải: Dòng một.\nDòng hai.\nMức độ: vận  dụng',
        'Câu 3: Một cộng một?\nA. 2\nB. 3\nĐáp án: A',
    ].join('\n\n'));
    expect(before).toMatchObject({ difficulty: 'KNOW', explanation: 'Đếm.', errors: [] });
    expect(after).toMatchObject({ difficulty: 'APPLY', explanation: 'Dòng một.\nDòng hai.', errors: [] });
    expect(none).toMatchObject({ difficulty: null, errors: [] });
});

test('nhận cách ghi mức độ quen thuộc, không phân biệt hoa thường', () => {
    expect(['Biết', 'nhận biết', 'NB', 'Biết.'].map(parseDifficulty)).toEqual(['KNOW', 'KNOW', 'KNOW', 'KNOW']);
    expect(['Hiểu', 'Thông hiểu', 'th'].map(parseDifficulty)).toEqual(['UNDERSTAND', 'UNDERSTAND', 'UNDERSTAND']);
    expect(['Vận dụng', 'VD'].map(parseDifficulty)).toEqual(['APPLY', 'APPLY']);
    expect(['Khó', 'Vận dụng cao', ''].map(parseDifficulty)).toEqual([null, null, null]);
});

test('báo lỗi mức độ ghi sai, ghi hai lần; trước dòng đáp án thì là nội dung', () => {
    const [wrong, twice, beforeAnswer] = parseQuestions([
        'Câu 1: Hai cộng hai?\nA. 3\nB. 4\nĐáp án: B\nMức độ: Khó',
        'Câu 2: Hai cộng hai?\nA. 3\nB. 4\nĐáp án: B\nMức độ: Biết\nMức độ: Hiểu',
        'Mức độ: Biết\nA. 3\nB. 4\nĐáp án: B',
    ].join('\n\n'));
    expect(wrong!.errors).toEqual(['Mức độ "Khó" không hợp lệ: ghi Biết, Hiểu hoặc Vận dụng.']);
    expect(twice!.errors).toEqual(['Dòng 12: có nhiều hơn một dòng Mức độ.']);
    expect(beforeAnswer).toMatchObject({ content: 'Mức độ: Biết', difficulty: null, errors: [] });
});

test('lựa chọn trống chữ được chấp nhận khi có hình, thiếu hình thì báo lỗi (ADR-0036)', () => {
    const [choice, trueFalse, wrapped] = parseQuestions([
        'Hình nào là đồ thị?\nA.\nB. chữ\nC.\nĐáp án: C',
        'Xét các ý\na) một\nb)\nc) ba\nd) bốn\nĐáp án: Đ S Đ Đ',
        'Câu\nA.\nmột\nB. hai\nĐáp án: A',
    ].join('\n\n'));
    expect(choice).toMatchObject({ options: ['', 'chữ', ''], correctOption: 2, errors: [] });
    expect(blankOptionErrors(choice!, () => false)).toEqual([
        'Lựa chọn A đang trống: ghi chữ hoặc thêm hình.',
        'Lựa chọn C đang trống: ghi chữ hoặc thêm hình.',
    ]);
    expect(blankOptionErrors(choice!, (index) => index === 0)).toEqual(['Lựa chọn C đang trống: ghi chữ hoặc thêm hình.']);
    expect(blankOptionErrors(choice!, () => true)).toEqual([]);
    expect(trueFalse!.errors).toEqual([]);
    expect(blankOptionErrors(trueFalse!, () => false)).toEqual(['Ý b đang trống: ghi chữ hoặc thêm hình.']);
    expect(wrapped!.options).toEqual(['một', 'hai']);
});

test('giữ thụt đầu dòng của đoạn code trong nội dung và lời giải', () => {
    const lines = [
        'Câu 40: Kết quả in ra là gì?',
        'def best(scores):',
        '    for s in scores:',
        '\t\tif s > 1:',
        '            return s',
        'print(best([7, 9]))',
        '  A. 7',
        '  B. 9',
        'Đáp án: A',
        'Lời giải: Xét vòng lặp',
        '    return s',
    ];
    const expected = {
        content: [
            'Kết quả in ra là gì?',
            'def best(scores):',
            '    for s in scores:',
            '        if s > 1:',
            '            return s',
            'print(best([7, 9]))',
        ].join('\n'),
        options: ['7', '9'],
        correctOption: 0,
        explanation: 'Xét vòng lặp\n    return s',
        errors: [],
    };
    expect(parseQuestions(lines.join('\n'))[0]).toMatchObject(expected);
    // Cả câu dán lùi vào đều nhau thì bỏ phần thụt chung.
    expect(parseQuestions(lines.map((line) => `  ${line}`).join('\n'))[0]).toMatchObject(expected);
});

test('khối code giữ dòng trống, không đọc dòng bên trong thành lựa chọn', () => {
    const code = '```python\ndef f():\n    return 1\n\n\nA. x = 2\nprint(f())\n```';
    const result = parseQuestions(
        `Câu 1: In ra gì?\n${code}\nA. 1\nB. 2\nĐáp án: A\nLời giải: Vì\n${code}\nMức độ: Biết\n\nCâu 2: Thủ đô?\nĐáp án: Hà Nội`,
    );
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
        content: `In ra gì?\n${code}`,
        options: ['1', '2'],
        explanation: `Vì\n${code}`,
        difficulty: 'KNOW',
        errors: [],
    });
    expect(result[1]).toMatchObject({ line: 24, content: 'Thủ đô?', errors: [] });
});

test('khối code thiếu dòng đóng báo lỗi và không nuốt câu sau', () => {
    const result = parseQuestions('Câu 1: In gì?\n```\nx\nA. 1\nB. 2\nĐáp án: A\n\nCâu 2: In gì?\n```\ny\n```\nA. 1\nB. 2\nĐáp án: B');
    expect(result.map((question) => question.errors)).toEqual([['Dòng 2: khối code thiếu dòng đóng ```.'], []]);
});

test('khối code trong lựa chọn báo lỗi một lần', () => {
    const [question] = parseQuestions('In gì?\nA. 1\n```\nx\n```\nB. 2\nĐáp án: A');
    expect(question!.errors).toEqual([
        'Dòng 3: khối code chỉ đặt được trong nội dung câu hỏi hoặc lời giải, không đặt trong lựa chọn.',
    ]);
});
