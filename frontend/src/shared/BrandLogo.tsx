import { SeasonMotif } from './appearance/SeasonMotif';
import { useAppearance } from './appearance/AppearanceProvider';
import styles from './BrandLogo.module.css';

type Props = {
    size?: 'sm' | 'md';
};

/**
 * Logo: chữ E ghép từ các dòng của phiếu trả lời trắc nghiệm, nét giữa kết thúc bằng ô đã tô. Đổi hình thì đổi cả
 * `public/favicon.svg` và `public/apple-touch-icon.png`. Dùng chung cho đầu trang, thanh bên và màn đăng nhập.
 * Bật giao diện theo mùa thì có thêm họa tiết của mùa sau tên.
 */
export function BrandLogo({ size = 'md' }: Props) {
    const { season } = useAppearance();
    return (
        <span className={`${styles.brand} ${styles[size]}`}>
            <span aria-hidden="true" className={styles.mark}>
                <svg viewBox="0 0 24 24" fill="none" className={styles.svg}>
                    <g stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                        <path d="M18 5.2H8.6A2.6 2.6 0 0 0 6 7.8v8.4a2.6 2.6 0 0 0 2.6 2.6H18" />
                        <path d="M6 12h5" />
                    </g>
                    <circle cx="15.2" cy="12" r="3" className={styles.bubble} />
                </svg>
            </span>
            <span>Exam Practice</span>
            {season !== null && <SeasonMotif season={season} size={size === 'sm' ? 16 : 20} />}
        </span>
    );
}
