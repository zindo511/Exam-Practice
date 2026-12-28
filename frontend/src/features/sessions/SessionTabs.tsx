import { Link } from 'react-router';
import styles from './Sessions.module.css';

export type SessionTab = 'overview' | 'questions' | 'monitor' | 'settings';

type Props = { sessionId: number; current: SessionTab };

/**
 * Các phần của một kỳ thi, theo bản thiết kế GiamSat. Bảng điểm nằm trong "Tổng quan"; "Đề thi" là bản đề của kỳ
 * thi, để sửa đáp án và hủy câu (ADR-0027).
 * Kỳ thi đã hủy không có gì để giám sát, nơi gọi tự ẩn thanh này.
 */
export function SessionTabs({ sessionId, current }: Props) {
    return (
        <nav aria-label="Các phần của kỳ thi" className={styles.tabs}>
            <Link
                to={`/teacher/sessions/${sessionId}`}
                aria-current={current === 'overview' ? 'page' : undefined}
                className={current === 'overview' ? styles.tabCurrent : styles.tab}
            >
                Tổng quan
            </Link>
            <Link
                to={`/teacher/sessions/${sessionId}/questions`}
                aria-current={current === 'questions' ? 'page' : undefined}
                className={current === 'questions' ? styles.tabCurrent : styles.tab}
            >
                Đề thi
            </Link>
            <Link
                to={`/teacher/sessions/${sessionId}/monitor`}
                aria-current={current === 'monitor' ? 'page' : undefined}
                className={current === 'monitor' ? styles.tabCurrent : styles.tab}
            >
                Giám sát
            </Link>
            <Link
                to={`/teacher/sessions/${sessionId}/settings`}
                aria-current={current === 'settings' ? 'page' : undefined}
                className={current === 'settings' ? styles.tabCurrent : styles.tab}
            >
                Cài đặt
            </Link>
        </nav>
    );
}
