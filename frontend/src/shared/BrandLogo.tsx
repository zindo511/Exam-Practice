import styles from './BrandLogo.module.css';

type Props = {
    size?: 'sm' | 'md' | 'lg';
    tone?: 'dark' | 'light';
};

/** Biểu trưng dùng chung cho đầu trang, thanh bên và màn đăng nhập. */
export function BrandLogo({ size = 'md', tone = 'dark' }: Props) {
    return (
        <span className={`${styles.brand} ${styles[size]} ${styles[tone]}`}>
            <span aria-hidden="true" className={styles.mark}>
                <svg viewBox="0 0 24 24" fill="none" className={styles.svg}>
                    <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" stroke="currentColor" strokeWidth="1.8" opacity="0.32" />
                    <path
                        d="M8 12.4L10.7 15.1L16.2 9.2"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            </span>
            <span className={styles.wordmark}>Exam Practice</span>
        </span>
    );
}
