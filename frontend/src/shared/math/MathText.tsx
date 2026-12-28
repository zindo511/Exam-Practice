import { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import './MathText.css';
import { splitMath, type MathSegment } from './splitMath';

/**
 * `\frac` trong dòng chữ mặc định dùng cỡ nhỏ (textstyle): tử và mẫu thu nhỏ, sát gạch ngang, có mũ là đè lên gạch.
 * Đề toán phổ thông luôn in phân số cỡ đầy đủ, nên `\frac` được hiểu như `\dfrac`. Ai cần phân số nhỏ thì gõ
 * `\tfrac`.
 */
const FRACTION_MACROS = { '\\frac': '\\dfrac' };

/** Công thức trong dòng có mã LaTeX không dài hơn mức này thì không bị ngắt giữa chừng (`T =` / `3x + 2y`). */
const UNBROKEN_FORMULA = 24;

/**
 * Hiển thị danh sách đoạn chữ + công thức LaTeX đã tách sẵn bằng KaTeX.
 */
export function MathSegments({ segments }: { segments: MathSegment[] }) {
    const rendered = useMemo(() => segments.map((segment) => (segment.kind !== 'math'
        ? segment
        : {
            ...segment,
            html: katex.renderToString(segment.value, {
                displayMode: segment.display,
                throwOnError: false,
                errorColor: 'var(--color-danger)',
                trust: false,
                strict: 'ignore',
                macros: FRACTION_MACROS,
            }),
        })), [segments]);

    return (
        <>
            {rendered.map((segment, index) => {
                if (segment.kind === 'code') {
                    // `code` chứ không phải `pre`, vì nội dung câu có chỗ nằm trong thẻ `p`, `span`.
                    return <code key={index} className="code-block">{segment.value}</code>;
                }
                if (segment.kind === 'inlineCode') {
                    const code = <code key={index} className="code-inline">{segment.value}</code>;
                    return segment.bold === true ? <strong key={index}>{code}</strong> : code;
                }
                const Tag = segment.bold === true ? 'strong' : 'span';
                return segment.kind === 'text'
                    ? <Tag key={index}>{segment.value}</Tag>
                    : (
                        <Tag
                            key={index}
                            className={!segment.display && segment.value.length <= UNBROKEN_FORMULA ? 'math-unbroken' : undefined}
                            dangerouslySetInnerHTML={{ __html: segment.html }}
                        />
                    );
            })}
        </>
    );
}

/**
 * Hiện text có công thức LaTeX bằng KaTeX và chữ đậm `**...**`, code trong dòng `` `...` `` và khối code giữa hai dòng ```. Phần chữ do React hiện như thường; chỉ HTML do KaTeX sinh ra mới
 * được chèn thẳng (KaTeX tự escape, `trust: false` chặn lệnh nhúng link hay HTML). Công thức gõ sai thì hiện
 * chữ đỏ thay vì làm vỡ trang.
 */
export function MathText({ text }: { text: string }) {
    const segments = useMemo(() => splitMath(text), [text]);
    return <MathSegments segments={segments} />;
}
