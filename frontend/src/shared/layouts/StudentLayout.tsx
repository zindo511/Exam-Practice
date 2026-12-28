import type { ReactNode } from 'react';
import { Layout } from 'antd';
import { Link } from 'react-router';
import { NotificationBell } from '../../features/notifications/NotificationBell';
import { useNotificationStream } from '../../features/notifications/stream';
import { BrandLogo } from '../BrandLogo';
import { PageOutlet } from '../transitions';
import { HeaderAccount } from './HeaderAccount';
import styles from './layouts.module.css';

/**
 * Khung trang học sinh: một thanh trên cùng có logo (quay về "Kỳ thi của tôi") và tài khoản. Học sinh chỉ có một
 * trang chính nên không có thanh điều hướng. Dùng làm route cha (nội dung là `Outlet`), hoặc bọc `children` cho
 * trang tự chọn có thanh trên hay không, như trang bài làm. `wide` nới cả khung nội dung lẫn thanh trên (để logo và
 * nội dung luôn thẳng một mép) cho trang nhiều nội dung, như xem lại bài làm có bảng câu bên cạnh.
 */
export function StudentLayout({ children, wide = false }: { children?: ReactNode; wide?: boolean }) {
    useNotificationStream();

    return (
        <Layout className={styles.page}>
            <Layout.Header className={`${styles.header} app-header`}>
                <div className={wide ? styles.headerInnerWide : styles.headerInner}>
                    <Link to="/student" className={styles.headerBrand} aria-label="Kỳ thi của tôi">
                        <BrandLogo size="sm" />
                    </Link>
                    <div className={styles.headerRight}>
                        <NotificationBell />
                        <HeaderAccount roleLabel="Học sinh" />
                    </div>
                </div>
            </Layout.Header>
            <Layout.Content className={wide ? styles.studentContentWide : styles.studentContent}>
                {children ?? <PageOutlet />}
            </Layout.Content>
        </Layout>
    );
}
