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
