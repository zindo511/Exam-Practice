import { BulbOutlined } from '@ant-design/icons';
import { MathText } from './math/MathText';
import styles from './ExplanationBox.module.css';

type Props = {
    text: string;
    /** Thu gọn padding khi đặt trong danh sách gọn (ngân hàng câu hỏi, nhập nhanh). */
    compact?: boolean;
};

/**
 * Hộp hiển thị lời giải / giải thích đáp án (hỗ trợ công thức LaTeX). Dùng chung cho cả phía giáo viên và
 * trang kết quả của học sinh (chỉ hiện cho học sinh khi `answersRevealed = true`).
 */
export function ExplanationBox({ text, compact = false }: Props) {
    return (
        <div className={compact ? styles.boxCompact : styles.box}>
            <div className={styles.title}>
                <BulbOutlined aria-hidden="true" />
                <span>Lời giải</span>
            </div>
            <div className={styles.content}>
                <MathText text={text} />
            </div>
        </div>
    );
}
