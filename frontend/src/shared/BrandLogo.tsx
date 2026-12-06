import styles from './BrandLogo.module.css';

type Props = {
    size?: 'sm' | 'md';
};

/** Biểu trưng dùng chung cho đầu trang, thanh bên và màn đăng nhập. */
export function BrandLogo({ size = 'md' }: Props) {
    return (
        <span className={`${styles.brand} ${styles[size]}`}>
            <span aria-hidden="true" className={styles.mark}>
                <svg viewBox="0 0 24 24" fill="none" className={styles.svg}>
                    <circle cx="7" cy="8" r="2.6" fill="currentColor" />
                    <path d="M12 8H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    <circle cx="7" cy="16" r="2.2" stroke="currentColor" strokeWidth="1.6" />
                    <path d="M12 16H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
            </span>
            <span>Exam Practice</span>
        </span>
    );
}
