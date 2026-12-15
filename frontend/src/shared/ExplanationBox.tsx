import { useMemo } from 'react';
import { BulbOutlined } from '@ant-design/icons';
import { MathSegments } from './math/MathText';
import { splitMathLines } from './math/splitMath';
import styles from './ExplanationBox.module.css';

type Props = {
    text: string;
    /** Thu gọn padding khi đặt trong danh sách gọn (ngân hàng câu hỏi, nhập nhanh). */
    compact?: boolean;
};

/**
 * Hộp hiển thị lời giải / giải thích đáp án (hỗ trợ công thức LaTeX). Mỗi dòng là một khối riêng có khoảng
 * thở dọc đủ rộng để dấu mũ, phân số và căn thức giữa các bước biến đổi không dính vào nhau.
 */
export function ExplanationBox({ text, compact = false }: Props) {
    const lines = useMemo(() => splitMathLines(text), [text]);

    return (
        <div className={compact ? styles.boxCompact : styles.box}>
            <div className={styles.title}>
                <BulbOutlined aria-hidden="true" />
                <span>Lời giải</span>
            </div>
            <div className={styles.content}>
                {lines.map((line, index) => (
                    <p key={index} className={styles.line}>
                        <MathSegments segments={line} />
                    </p>
                ))}
            </div>
        </div>
    );
}
