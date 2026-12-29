import type { ReactNode } from 'react';
import { CheckOutlined, CloseOutlined, FlagFilled, MinusOutlined, PieChartOutlined, StopOutlined } from '@ant-design/icons';
import type { ExamPart } from './examParts';
import styles from './QuestionGrid.module.css';

/**
 * Trạng thái một ô. Lúc làm bài: `empty`, `incomplete` (câu đúng sai còn ý chưa chọn), `answered`. Khi đã chấm:
 * `correct`, `partial` (đúng một phần), `wrong`, `blank` (bỏ trống), `voided` (câu đã hủy).
 */
export type GridState = 'empty' | 'incomplete' | 'answered' | 'correct' | 'partial' | 'wrong' | 'blank' | 'voided';

/** Mỗi trạng thái một dấu riêng, để không chỉ phân biệt bằng màu; ô chưa trả lời và làm dở nhận ra bằng nền và viền. */
const MARK: Record<GridState, ReactNode> = {
    empty: null,
    incomplete: null,
    answered: <CheckOutlined />,
    correct: <CheckOutlined />,
    partial: <PieChartOutlined />,
    wrong: <CloseOutlined />,
    blank: <MinusOutlined />,
    voided: <StopOutlined />,
};

export type GridCell = {
    key: number;
    number: number;
    state: GridState;
    /** Tên ô cho trình đọc màn hình, phải nói cả trạng thái. */
    label: string;
    current?: boolean;
    flagged?: boolean;
};

export type GridLegend = { mark: GridState | 'current' | 'flag'; text: string };

type Props = {
    cells: GridCell[];
    /** Các phần của đề; từ hai phần trở lên thì có nhãn chen giữa các ô (ADR-0034). */
    parts?: ExamPart<unknown>[];
    legend: GridLegend[];
    /** Màn hẹp thì các ô xếp một hàng cuộn ngang và ẩn chú thích, cho bảng câu dính ở đầu trang. */
    stripOnNarrow?: boolean;
    onSelect: (index: number) => void;
};

/**
 * Bảng số câu dùng chung cho màn làm bài, trang kết quả, trang giáo viên xem bài và hộp xem trước đề, để một màu và một
 * dấu luôn có cùng nghĩa. Khung bao ngoài và tiêu đề do từng trang tự đặt.
 */
export function QuestionGrid({ cells, parts = [], legend, stripOnNarrow = false, onSelect }: Props) {
    return (
        <>
            <nav aria-label="Danh sách câu" className={`${styles.grid} ${stripOnNarrow ? styles.strip : ''}`}>
                {cells.map((cell, index) => {
                    const part = parts.length > 1 ? parts.find((p) => p.first === index) : undefined;
                    const button = (
                        <button
                            key={cell.key}
                            type="button"
                            className={`${styles[cell.state]} ${cell.current ? styles.current : ''}`}
                            aria-label={cell.label}
                            aria-current={cell.current ? 'true' : undefined}
                            onClick={() => onSelect(index)}
                        >
                            {cell.number}
                            {MARK[cell.state] !== null && <span aria-hidden="true" className={styles.mark}>{MARK[cell.state]}</span>}
                            {cell.flagged && <FlagFilled aria-hidden="true" className={styles.flag} />}
                        </button>
                    );
                    return part === undefined ? button : [
                        <div key={`part-${index}`} className={styles.part} title={part.title}>
                            {part.label}
                            <span className={styles.partTitle}>{part.title}</span>
                        </div>,
                        button,
                    ];
                })}
            </nav>
            <div className={`${styles.legend} ${stripOnNarrow ? styles.stripLegend : ''}`}>
                {legend.map(({ mark, text }) => (
                    <div key={mark}>
                        {mark === 'flag'
                            ? <FlagFilled aria-hidden="true" className={styles.legendFlag} />
                            : (
                                <span aria-hidden="true" className={`${styles.swatch} ${styles[mark]}`}>
                                    {mark === 'current' ? null : MARK[mark]}
                                </span>
                            )}
                        {text}
                    </div>
                ))}
            </div>
        </>
    );
}
