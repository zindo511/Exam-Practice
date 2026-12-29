import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { MathText } from '../../shared/math/MathText';
import { OptionImage } from '../../shared/QuestionImage';
import { STATEMENT_LABELS } from '../questions/api';
import styles from './TrueFalseInput.module.css';

type Props = {
    /** 4 ý của câu, theo thứ tự gốc (không đảo, ADR-0034). */
    statements: string[];
    /** Đúng sai đã chọn từng ý; `null` là ý chưa chọn, cả mảng `null` là chưa trả lời. */
    value: (boolean | null)[] | null;
    /** Không truyền là chỉ xem (màn kết quả). */
    onChoose?: (index: number, flag: boolean) => void;
    disabled?: boolean;
    /** Có thì đánh dấu từng ý đúng hay sai và hiện đáp án. */
    correctFlags?: boolean[] | null;
    /** Hình của từng ý (ADR-0036); `null` là không có hình nào. */
    imageUrls?: (string | null)[] | null;
};

const CHOICES = [
    { flag: true, label: 'Đúng' },
    { flag: false, label: 'Sai' },
] as const;

/**
 * Câu đúng sai: mỗi ý a) b) c) d) một dòng với hai nút Đúng / Sai. Bấm lại nút đang chọn là bỏ chọn ý đó. Dùng nút
 * bấm có `aria-pressed` thay cho radio để bỏ chọn được.
 */
export function TrueFalseInput({ statements, value, onChoose, disabled = false, correctFlags = null, imageUrls = null }: Props) {
    return (
        <div className={styles.statements}>
            {statements.map((statement, index) => {
                const label = STATEMENT_LABELS[index] ?? String(index + 1);
                const chosen = value?.[index] ?? null;
                const correct = correctFlags?.[index];
                // Chưa trả lời cả câu thì chỉ hiện đáp án, không tô sai từng ý.
                const verdict = correct === undefined || value === null ? null : chosen === correct ? 'right' : 'wrong';
                const rowClass = verdict === 'right' ? styles.rowRight : verdict === 'wrong' ? styles.rowWrong : styles.row;
                return (
                    <div key={index} className={rowClass} role="group" aria-label={`Ý ${label}`}>
                        <span aria-hidden="true" className={styles.label}>{label})</span>
                        <span className={styles.text}>
                            <MathText text={statement} />
                            <OptionImage url={imageUrls?.[index] ?? null} alt={`Hình của ý ${label}`} />
                        </span>
                        <span className={styles.choices}>
                            {CHOICES.map(({ flag, label: choiceLabel }) => {
                                const pressed = chosen === flag;
                                // Có đáp án thì nút đáp án đúng viền xanh kèm dấu tích, để thấy ngay không cần đọc ghi chú.
                                const isKey = correct === flag;
                                const className = pressed ? styles.choicePressed : isKey ? styles.choiceKey : styles.choice;
                                const content = (
                                    <>
                                        {/* Đang làm: tích là ý đã chọn. Xem kết quả: tích là đáp án đúng. */}
                                        {(isKey || (pressed && onChoose !== undefined)) && <CheckOutlined aria-hidden="true" />}
                                        {choiceLabel}
                                        {isKey && <span className={styles.srOnly}> (đáp án)</span>}
                                    </>
                                );
                                return onChoose === undefined ? (
                                    <span key={choiceLabel} className={className}>
                                        {content}
                                        {pressed && <span className={styles.srOnly}> (đã chọn)</span>}
                                    </span>
                                ) : (
                                    <button
                                        key={choiceLabel}
                                        type="button"
                                        className={className}
                                        aria-pressed={pressed}
                                        disabled={disabled}
                                        onClick={() => onChoose(index, flag)}
                                    >
                                        {content}
                                    </button>
                                );
                            })}
                        </span>
                        {verdict !== null && (
                            <span className={verdict === 'right' ? styles.noteRight : styles.noteWrong}>
                                {verdict === 'right' && <CheckOutlined aria-hidden="true" />}
                                {verdict === 'wrong' && <CloseOutlined aria-hidden="true" />}
                                {verdict === 'right' ? 'Trả lời đúng' : chosen === null ? 'Bỏ trống' : 'Trả lời sai'}
                            </span>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
