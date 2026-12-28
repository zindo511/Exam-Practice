import type { ReactNode } from 'react';
import { BrandLogo } from '../../shared/BrandLogo';
import { SeasonScene } from '../../shared/appearance/SeasonScene';
import styles from './AuthShell.module.css';

const CHOICES = ['A', 'B', 'C', 'D'];

/** Ô được tô ở mỗi câu của phiếu trả lời minh họa. */
const FILLED = [1, 3, 0, 2, 1];

const POINTS = [
    { who: 'Học sinh', what: 'Nhập mã giáo viên gửi là vào thi. Đáp án tự lưu sau mỗi lần chọn.' },
    { who: 'Giáo viên', what: 'Soạn đề từ ngân hàng câu hỏi, mở kỳ thi và theo dõi cả lớp đang làm bài.' },
];

/** Khung chung của màn đăng nhập, đăng ký, quên mật khẩu: giới thiệu bên trái (chỉ ở màn rộng), biểu mẫu bên phải. */
export function AuthShell({ children }: { children: ReactNode }) {
    return (
        <div className={styles.shell}>
            <SeasonScene />
            <aside aria-label="Giới thiệu" className={styles.intro}>
                <BrandLogo size="md" />
                <div className={styles.pitch}>
                    <p className={styles.headline}>Soạn đề, mở kỳ thi và làm bài ở cùng một nơi.</p>
                    <dl className={styles.points}>
                        {POINTS.map(({ who, what }) => (
                            <div key={who}>
                                <dt>{who}</dt>
                                <dd>{what}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
                <AnswerSheet />
            </aside>
            <div className={styles.form}>
                <div className={styles.brand}><BrandLogo size="md" /></div>
                {children}
            </div>
        </div>
    );
}

/** Phiếu trả lời trắc nghiệm, cùng ý với logo. Chỉ để trang trí. */
function AnswerSheet() {
    return (
        <div aria-hidden="true" className={styles.sheet}>
            {FILLED.map((filled, row) => (
                <div key={row} className={styles.sheetRow}>
                    <span className={styles.number}>{row + 1}</span>
                    {CHOICES.map((choice, index) => (
                        <span key={choice} className={index === filled ? styles.bubbleFilled : styles.bubble}>{choice}</span>
                    ))}
                </div>
            ))}
        </div>
    );
}
