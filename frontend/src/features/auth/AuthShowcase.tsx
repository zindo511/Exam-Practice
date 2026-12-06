import { CheckCircleOutlined, SafetyCertificateOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { BrandLogo } from '../../shared/BrandLogo';
import styles from './AuthPage.module.css';

const HIGHLIGHTS = [
    {
        icon: <ThunderboltOutlined />,
        title: 'Soạn đề nhanh, hỗ trợ công thức toán',
        desc: 'Tổ chức ngân hàng câu hỏi theo thư mục, nhập hàng loạt và hiển thị KaTeX sắc nét.',
    },
    {
        icon: <SafetyCertificateOutlined />,
        title: 'Phòng chờ trực tiếp & giám sát thời gian thực',
        desc: 'Học sinh vào thi bằng mã 6 ký tự, theo dõi tiến độ làm bài và cảnh báo tức thì.',
    },
    {
        icon: <CheckCircleOutlined />,
        title: 'Tự lưu đáp án & chấm điểm minh bạch',
        desc: 'Lưu ngay khi chọn, tổng hợp điểm chi tiết và xem lại từng câu rõ ràng.',
    },
];

/** Cột giới thiệu bên trái của màn đăng nhập / đăng ký trên màn rộng. */
export function AuthShowcase() {
    return (
        <aside className={styles.showcase} aria-hidden="true">
            <div className={styles.showcaseTop}>
                <BrandLogo size="md" tone="light" />
            </div>

            <div className={styles.showcaseBody}>
                <div className={styles.showcaseBadge}>Nền tảng khảo thí trực tuyến</div>
                <h2 className={styles.showcaseTitle}>
                    Tổ chức thi trực tuyến chuẩn xác và tối giản.
                </h2>
                <p className={styles.showcaseDesc}>
                    Từ soạn ngân hàng câu hỏi đến mở phòng thi và chấm điểm tự động — gọn gàng cho giáo viên, tập trung cho học sinh.
                </p>

                <ul className={styles.featureList}>
                    {HIGHLIGHTS.map((item) => (
                        <li key={item.title} className={styles.featureItem}>
                            <span className={styles.featureIcon}>{item.icon}</span>
                            <div className={styles.featureText}>
                                <div className={styles.featureTitle}>{item.title}</div>
                                <div className={styles.featureDesc}>{item.desc}</div>
                            </div>
                        </li>
                    ))}
                </ul>
            </div>

            <div className={styles.showcaseFoot}>
                Exam Practice · Dành cho giáo viên và học sinh
            </div>
        </aside>
    );
}
