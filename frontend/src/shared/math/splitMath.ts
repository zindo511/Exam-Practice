/**
 * Tách text có công thức LaTeX thành các đoạn chữ và công thức (ADR-0021):
 * `$...$` là công thức trong dòng, `$$...$$` là công thức đứng riêng một dòng, `\$` là dấu đô la thật.
 * Dấu `$` không có dấu đóng thì giữ nguyên là chữ, để câu cũ có `$` vẫn hiện đúng.
 */

export type MathSegment =
    | { kind: 'text'; value: string }
    | { kind: 'math'; value: string; display: boolean };

export function splitMath(text: string): MathSegment[] {
    const segments: MathSegment[] = [];
    let buffer = '';
    let i = 0;

    function pushText(value: string): void {
        const last = segments[segments.length - 1];
        if (last?.kind === 'text') {
            last.value += value;
        } else if (value !== '') {
            segments.push({ kind: 'text', value });
        }
    }

    while (i < text.length) {
        if (text.startsWith('\\$', i)) {
            buffer += '$';
            i += 2;
            continue;
        }
        if (text[i] !== '$') {
            buffer += text[i];
            i++;
            continue;
        }
        const display = text.startsWith('$$', i);
        const delimiter = display ? '$$' : '$';
        const end = findClosing(text, i + delimiter.length, delimiter);
        const value = end === -1 ? '' : text.slice(i + delimiter.length, end);
        if (value.trim() === '') {
            // Không có dấu đóng hoặc công thức rỗng: coi là chữ.
            buffer += delimiter;
            i += delimiter.length;
            continue;
        }
        pushText(buffer);
        buffer = '';
        segments.push({ kind: 'math', value, display });
        i = end + delimiter.length;
    }
    pushText(buffer);
    return segments;
}

/**
 * Tách nội dung theo từng dòng (dựa trên kết quả `splitMath`) để mỗi bước lời giải có khoảng thở riêng,
 * đồng thời giữ nguyên các khối `$$...$$` viết trên nhiều dòng mà không làm vỡ công thức.
 */
export function splitMathLines(text: string): MathSegment[][] {
    const lines: MathSegment[][] = [];
    let current: MathSegment[] = [];

    function flush(): void {
        const hasContent = current.some((seg) => seg.kind === 'math' || seg.value.trim() !== '');
        if (hasContent) {
            lines.push(current);
        }
        current = [];
    }

    for (const segment of splitMath(text)) {
        if (segment.kind === 'math') {
            current.push(segment);
            continue;
        }
        const parts = segment.value.split(/\r?\n/);
        if (parts[0] !== '') {
            current.push({ kind: 'text', value: parts[0]! });
        }
        for (let i = 1; i < parts.length; i++) {
            flush();
            if (parts[i] !== '') {
                current.push({ kind: 'text', value: parts[i]! });
            }
        }
    }
    flush();
    return lines;
}

/** Vị trí dấu đóng đầu tiên, bỏ qua `\$` bên trong công thức. */
function findClosing(text: string, from: number, delimiter: string): number {
    let i = from;
    while (i < text.length) {
        if (text[i] === '\\') {
            i += 2;
            continue;
        }
        if (text.startsWith(delimiter, i)) {
            return i;
        }
        i++;
    }
    return -1;
}
