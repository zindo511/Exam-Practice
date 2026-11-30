import styles from './QuestionImage.module.css';

/**
 * Ảnh đi kèm câu hỏi (ADR-0023). Đường dẫn không cần đăng nhập và trình duyệt cache lâu, nên màn làm bài
 * tải lại định kỳ cũng không tải lại ảnh. Không có ảnh thì không hiện gì.
 */
export function QuestionImage({ url, alt = 'Hình của câu hỏi' }: { url: string | null; alt?: string }) {
    if (url === null) {
        return null;
    }
    return <img src={url} alt={alt} loading="lazy" className={styles.image} />;
}
