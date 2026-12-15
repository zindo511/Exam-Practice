import { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import './MathText.css';
import { splitMath } from './splitMath';

/**
 * Hiện text có công thức LaTeX bằng KaTeX. Phần chữ do React hiện như thường; chỉ HTML do KaTeX sinh ra mới
 * được chèn thẳng (KaTeX tự escape, `trust: false` chặn lệnh nhúng link hay HTML). Công thức gõ sai thì hiện
 * chữ đỏ thay vì làm vỡ trang.
 */
export function MathText({ text }: { text: string }) {
    const segments = useMemo(() => splitMath(text).map((segment) => (segment.kind === 'text'
        ? segment
        : {
            ...segment,
            html: katex.renderToString(segment.value, {
                displayMode: segment.display,
                throwOnError: false,
                trust: false,
                strict: 'ignore',
            }),
        })), [text]);

    return (
        <>
            {segments.map((segment, index) => (segment.kind === 'text'
                ? <span key={index}>{segment.value}</span>
                : <span key={index} dangerouslySetInnerHTML={{ __html: segment.html }} />))}
        </>
    );
}
