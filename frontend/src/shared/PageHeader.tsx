import type { ReactNode } from 'react';
import { Typography } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { Link } from 'react-router';
import styles from './PageHeader.module.css';

type Props = {
    title: ReactNode;
    /** Dòng phụ dưới tiêu đề, ví dụ số câu hỏi. */
    subtitle?: ReactNode;
    /** Link quay lại phía trên tiêu đề. */
    back?: { to: string; label: string };
    /** Thay cho `back` khi trang nằm sâu trong cây, ví dụ breadcrumb thư mục. */
    breadcrumb?: ReactNode;
    /** Nhãn cạnh tiêu đề, như trạng thái. */
    tags?: ReactNode;
    /** Nút thao tác bên phải; màn hẹp thì xuống dòng dưới tiêu đề. */
    extra?: ReactNode;
    /** Phần dưới hàng tiêu đề, như thanh tab. */
    children?: ReactNode;
};

/** Link quay lại trang cha, đặt trên tiêu đề. */
export function BackLink({ to, label }: { to: string; label: string }) {
    return (
        <Link to={to} className={styles.back}>
            <ArrowLeftOutlined aria-hidden="true" /> {label}
        </Link>
    );
}

/**
 * Đầu trang dùng chung: tiêu đề h1, nhãn, nút thao tác, link quay lại. Mọi trang có tiêu đề đều dùng component
 * này để khoảng cách và cỡ chữ đầu trang giống nhau. Hàng tiêu đề cao ít nhất bằng một nút lớn, nên có nút hay
 * không thì phần bên dưới vẫn ở cùng chỗ.
 */
export function PageHeader({ title, subtitle, back, breadcrumb, tags, extra, children }: Props) {
    return (
        <header className={styles.header}>
            {breadcrumb ?? (back !== undefined && (
                <BackLink {...back} />
            ))}
            <div className={styles.row}>
                <div className={styles.titleGroup}>
                    <div className={styles.titleLine}>
                        <Typography.Title level={1} className={styles.title}>{title}</Typography.Title>
                        {tags !== undefined && <div className={styles.tags}>{tags}</div>}
                    </div>
                    {subtitle !== undefined && <div className={styles.subtitle}>{subtitle}</div>}
                </div>
                {extra !== undefined && <div className={styles.extra}>{extra}</div>}
            </div>
            {children}
        </header>
    );
}
