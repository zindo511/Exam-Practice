import { Spin } from 'antd';
import styles from './FullPageSpin.module.css';

/** Đang tải cả trang, như lúc chờ thông tin người đăng nhập. */
export function FullPageSpin() {
    return (
        <div className={styles.page}>
            <Spin size="large" />
        </div>
    );
}
