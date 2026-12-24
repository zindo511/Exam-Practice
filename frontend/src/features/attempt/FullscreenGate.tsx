import { Button } from 'antd';
import { FullscreenOutlined } from '@ant-design/icons';
import styles from './Attempt.module.css';
import { enterFullscreen } from './fullscreen';

/**
 * Màn chắn thay cho đề khi kỳ thi có giám sát mà học sinh chưa ở toàn màn hình (ADR-0022). Trình duyệt chỉ cho vào
 * toàn màn hình khi người dùng bấm, nên tải lại trang hay mở từ link cũng phải qua nút này.
 */
export function FullscreenGate() {
    return (
        <main className={styles.gate}>
            <div className={styles.gateCard}>
                <FullscreenOutlined aria-hidden="true" className={styles.gateIcon} />
                <div role="alert">
                    <h2 className={styles.gateTitle}>Vào toàn màn hình để xem đề</h2>
                    <p className={styles.gateText}>
                        Kỳ thi này có giám sát nên đề chỉ hiện khi toàn màn hình. Câu trả lời của bạn vẫn được giữ nguyên.
                    </p>
                    <p className={styles.gateText}>
                        <strong>Đồng hồ vẫn đang chạy.</strong> Mỗi lần thoát toàn màn hình đều được ghi lại cho giáo viên.
                    </p>
                </div>
                <Button type="primary" size="large" icon={<FullscreenOutlined />} onClick={enterFullscreen}>
                    Vào toàn màn hình
                </Button>
                {/* Luôn hiện: trình duyệt nhúng trong ứng dụng khác có thể không vào mà cũng không báo lỗi. */}
                <p className={styles.gateHint}>
                    Bấm mà không vào được? Hãy mở bài bằng Chrome hoặc Edge, hoặc báo giáo viên để được hỗ trợ.
                </p>
            </div>
        </main>
    );
}
