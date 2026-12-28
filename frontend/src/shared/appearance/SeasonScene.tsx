import { SeasonMotif } from './SeasonMotif';
import { useAppearance } from './AppearanceProvider';
import styles from './SeasonScene.module.css';

/** Vị trí ngang (%), cỡ (px), thời gian rơi và độ trễ (giây; số âm để vào trang là đã có họa tiết đang rơi). */
const PIECES = [
    { left: 4, size: 22, duration: 19, delay: -3 },
    { left: 13, size: 15, duration: 24, delay: -15 },
    { left: 21, size: 26, duration: 21, delay: -9 },
    { left: 31, size: 14, duration: 27, delay: -20 },
    { left: 42, size: 18, duration: 23, delay: -6 },
    { left: 57, size: 14, duration: 26, delay: -12 },
    { left: 67, size: 24, duration: 20, delay: -17 },
    { left: 77, size: 16, duration: 25, delay: -2 },
    { left: 86, size: 27, duration: 22, delay: -11 },
    { left: 95, size: 17, duration: 18, delay: -7 },
];

/**
 * Hoa, lá hay tuyết rơi nhẹ phía sau biểu mẫu ở các màn đăng nhập, đăng ký, quên mật khẩu. Không đặt ở trang khác,
 * nhất là màn làm bài, để không gây phân tâm.
 */
export function SeasonScene() {
    const { season } = useAppearance();
    if (season === null) {
        return null;
    }
    return (
        <div aria-hidden="true" className={styles.scene}>
            {PIECES.map(({ left, size, duration, delay }) => (
                <span
                    key={left}
                    className={styles.piece}
                    style={{ left: `${left}%`, animationDuration: `${duration}s`, animationDelay: `${delay}s` }}
                >
                    <SeasonMotif season={season} size={size} />
                </span>
            ))}
        </div>
    );
}
