/**
 * Tách text có công thức LaTeX thành các đoạn chữ và công thức (ADR-0021):
 * `$...$` là công thức trong dòng, `$$...$$` là công thức đứng riêng một dòng, `\$` là dấu đô la thật.
 * Dấu `$` không có dấu đóng thì giữ nguyên là chữ, để câu cũ có `$` vẫn hiện đúng.
 *
 * `**...**` là chữ đậm, có thể chứa công thức; xem {@link applyBold}.
 *
 * `` `...` `` là code trong dòng, hai dấu phải cùng dòng; dấu lẻ giữ nguyên là chữ.
 * Đoạn nằm giữa hai dòng ``` là khối code, giữ nguyên từng ký tự: `$` và `**` bên trong cả hai loại code không có nghĩa đặc biệt.
 */

type InlineSegment =
    | { kind: 'text'; value: string; bold?: boolean }
    | { kind: 'math'; value: string; display: boolean; bold?: boolean }
    | { kind: 'inlineCode'; value: string; bold?: boolean };

export type MathSegment = InlineSegment | { kind: 'code'; value: string };

/** Dòng mở có thể ghi tên ngôn ngữ (```python); không có dòng đóng thì giữ nguyên là chữ. */
const CODE_BLOCK = /^[ \t]*```[^\n`]*\n([\s\S]*?)\n?^[ \t]*```[ \t]*$/gmu;

export function splitMath(text: string): MathSegment[] {
    const segments: MathSegment[] = [];
    let from = 0;
    for (const match of text.matchAll(CODE_BLOCK)) {
        // Khối code tự đứng riêng dòng, nên bỏ dấu xuống dòng sát trước và sát sau để không dư một dòng trống.
        segments.push(...splitText(text.slice(from, match.index).replace(/\n$/u, '')));
        segments.push({ kind: 'code', value: match[1]! });
        from = match.index + match[0].length;
        if (text[from] === '\n') {
            from++;
        }
    }
    segments.push(...splitText(text.slice(from)));
    return segments;
}

function splitText(text: string): InlineSegment[] {
    return applyBold(splitFormulas(text));
}

const BOLD = '**';

/**
 * Đánh dấu các đoạn nằm giữa hai dấu `**` cùng dòng là chữ đậm. Như Markdown, dấu mở phải đứng sát chữ phía sau, dấu
 * đóng sát chữ phía trước; dấu lẻ hay đứng rời ("2 ** 3") giữ nguyên là chữ. Dấu `**` trong công thức không bị đụng tới.
 */
function applyBold(segments: InlineSegment[]): InlineSegment[] {
    const result: InlineSegment[] = [];
    /** Vị trí trong `result` của dấu mở chưa có dấu đóng. */
    let open: number | null = null;

    segments.forEach((segment, index) => {
        if (segment.kind !== 'text') {
            result.push(segment);
            return;
        }
        const parts = segment.value.split(BOLD);
        parts.forEach((part, i) => {
            if (i > 0) {
                // Hết đoạn chữ thì bên cạnh là công thức (tính là sát chữ), hoặc là đầu, cuối của cả text.
                const before = parts[i - 1] === '' ? i > 1 || index > 0 : !/\s$/u.test(parts[i - 1]!);
                const after = part === '' ? i < parts.length - 1 || index < segments.length - 1 : !/^\s/u.test(part);
                if (open !== null && before && result.length > open + 1) {
                    for (let k = open + 1; k < result.length; k++) {
                        result[k] = { ...result[k]!, bold: true };
                    }
                    result.splice(open, 1);
                    open = null;
                } else {
                    if (open === null && after) {
                        open = result.length;
                    }
                    result.push({ kind: 'text', value: BOLD });
                }
            }
            if (part !== '') {
                result.push({ kind: 'text', value: part });
            }
            if (part.includes('\n')) {
                open = null;
            }
        });
    });
    return mergeText(result);
}

/** Gộp các đoạn chữ liền nhau cùng kiểu đậm hay thường. */
function mergeText(segments: InlineSegment[]): InlineSegment[] {
    const merged: InlineSegment[] = [];
    for (const segment of segments) {
        const last = merged[merged.length - 1];
        if (segment.kind === 'text' && last?.kind === 'text' && last.bold === segment.bold) {
            merged[merged.length - 1] = { ...last, value: last.value + segment.value };
        } else {
            merged.push(segment);
        }
    }
    return merged;
}

const INLINE_CODE = /^`([^`\n]*[^`\s][^`\n]*)`/u;

/** Tách công thức và code trong dòng khỏi phần chữ. */
function splitFormulas(text: string): InlineSegment[] {
    const segments: InlineSegment[] = [];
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
        const code = text[i] === '`' ? INLINE_CODE.exec(text.slice(i)) : null;
        if (code !== null) {
            pushText(buffer);
            buffer = '';
            segments.push({ kind: 'inlineCode', value: code[1]! });
            i += code[0].length;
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
        const hasContent = current.some((seg) => seg.kind !== 'text' || seg.value.trim() !== '');
        if (hasContent) {
            lines.push(current);
        }
        current = [];
    }

    for (const segment of splitMath(text)) {
        if (segment.kind === 'code') {
            flush();
            lines.push([segment]);
            continue;
        }
        if (segment.kind !== 'text') {
            current.push(segment);
            continue;
        }
        const parts = segment.value.split(/\r?\n/);
        if (parts[0] !== '') {
            current.push({ ...segment, value: parts[0]! });
        }
        for (let i = 1; i < parts.length; i++) {
            flush();
            if (parts[i] !== '') {
                current.push({ ...segment, value: parts[i]! });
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
