import type { ReactNode } from 'react';
import { RightOutlined } from '@ant-design/icons';
import { Link } from 'react-router';
import styles from './TeacherOverviewPage.module.css';

/** Các mảnh dùng chung cho trang Tổng quan của giáo viên và của quản trị viên. */

const TODAY = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });

export function Today({ now }: { now: Date }) {
    return <span className={styles.today}>{TODAY.format(now)}</span>;
}

type PanelProps = {
    title: string;
    /** Link tới danh sách đầy đủ, chỉ hiện khi có dòng. */
    all: { to: string; label: string };
    /** Hiện thay danh sách khi không có dòng nào. */
    empty: ReactNode;
    children: ReactNode[];
};

export function OverviewPanel({ title, all, empty, children }: PanelProps) {
    return (
        <section aria-label={title} className={styles.panel}>
            <div className={styles.panelHead}>
                <h2 className={styles.sectionTitle}>{title}</h2>
                {children.length > 0 && <Link to={all.to} className={styles.all}>{all.label}</Link>}
            </div>
            {children.length === 0 ? empty : <ul className={styles.rows}>{children}</ul>}
        </section>
    );
}

type RowProps = {
    to: string;
    state?: object;
    lead: ReactNode;
    title: string;
    note: string;
    /** Dòng thêm dưới ghi chú. */
    extra?: ReactNode;
    /** Chữ bên phải, nói bấm vào thì làm gì. */
    aside?: ReactNode;
};

/** Một dòng bấm được cả hàng. */
export function OverviewRow({ to, state, lead, title, note, extra, aside }: RowProps) {
    return (
        <li>
            <Link to={to} state={state} className={styles.row}>
                {lead}
                <span className={styles.rowMain}>
                    <span className={styles.rowTitle}>{title}</span>
                    <span className={styles.note}>{note}</span>
                    {extra}
                </span>
                {aside}
                <RightOutlined aria-hidden="true" className={styles.chevron} />
            </Link>
        </li>
    );
}
