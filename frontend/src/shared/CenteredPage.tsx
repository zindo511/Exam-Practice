import type { ReactNode } from 'react';
import { Spin } from 'antd';
import styles from './CenteredPage.module.css';

/** Nội dung nằm giữa màn hình, cho trang trạng thái như 404, lỗi, đang tải. */
export function CenteredPage({ children }: { children: ReactNode }) {
    return <div className={styles.page}>{children}</div>;
}

/** Đang tải cả trang, như lúc chờ thông tin người đăng nhập. */
export function FullPageSpin() {
    return (
        <CenteredPage>
            <Spin size="large" />
        </CenteredPage>
    );
}
