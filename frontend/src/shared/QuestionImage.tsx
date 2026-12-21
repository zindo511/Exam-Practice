import { Image } from 'antd';
import styles from './QuestionImage.module.css';

type Props = {
    url: string | null;
    alt?: string;
    /**
     * Ảnh nhỏ, bấm để xem cỡ lớn: dùng ở danh sách (ngân hàng câu hỏi, soạn đề) để lướt nhanh. Màn làm bài và
     * kết quả để mặc định (cỡ thật), vì học sinh cần đọc hình ngay.
     */
    thumbnail?: boolean;
};

/**
 * Ảnh đi kèm câu hỏi (ADR-0023). Đường dẫn không cần đăng nhập và trình duyệt cache lâu, nên màn làm bài
 * tải lại định kỳ cũng không tải lại ảnh. Không có ảnh thì không hiện gì.
 */
export function QuestionImage({ url, alt = 'Hình của câu hỏi', thumbnail = false }: Props) {
    if (url === null) {
        return null;
    }
    if (thumbnail) {
        // Bọc ngoài thay vì rootClassName: Ant Design áp rootClassName cả vào cửa sổ xem ảnh lớn.
        return (
            <div className={styles.thumbnail}>
                <Image src={url} alt={alt} title="Bấm để xem hình lớn" />
            </div>
        );
    }
    return <img src={url} alt={alt} loading="lazy" className={styles.image} />;
}

/**
 * Hình của một lựa chọn hay một ý (ADR-0036), hiện dưới chữ của lựa chọn. Nhỏ hơn hình của câu để bốn lựa chọn cùng
 * nằm gọn trên màn hình; `thumbnail` cho danh sách của giáo viên (bấm xem lớn). Không có hình thì không hiện gì.
 */
export function OptionImage({ url, alt, thumbnail = false }: { url: string | null; alt: string; thumbnail?: boolean }) {
    if (url === null) {
        return null;
    }
    if (thumbnail) {
        return (
            <span className={styles.optionThumbnail}>
                <Image src={url} alt={alt} title="Bấm để xem hình lớn" />
            </span>
        );
    }
    return <img src={url} alt={alt} loading="lazy" className={styles.optionImage} />;
}
