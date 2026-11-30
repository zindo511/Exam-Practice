import { Link } from 'react-router';
import styles from './Sessions.module.css';

type Props = { sessionId: number; current: 'overview' | 'monitor' };

/**
 * Các phần của một kỳ thi, theo bản thiết kế GiamSat. Bảng điểm nằm trong "Tổng quan" nên chỉ có hai tab.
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
                to={`/teacher/sessions/${sessionId}/monitor`}
                aria-current={current === 'monitor' ? 'page' : undefined}
                className={current === 'monitor' ? styles.tabCurrent : styles.tab}
            >
                Giám sát
            </Link>
        </nav>
    );
}
