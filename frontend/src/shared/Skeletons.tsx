import type { ReactNode } from 'react';
import styles from './Skeletons.module.css';

/** Khung chờ có hình dáng gần với nội dung thật, để lúc dữ liệu về trang không nhảy. */

function Loading({ className, children }: { className: string | undefined; children: ReactNode }) {
    return <div role="status" aria-label="Đang tải" className={className}>{children}</div>;
}

/** Mảng `count` phần tử cố định; thứ tự không đổi nên dùng chỉ số làm key. */
function times(count: number, render: (index: number) => ReactNode): ReactNode[] {
    return Array.from({ length: count }, (_, index) => render(index));
}

/** Danh sách thẻ: kỳ thi, lịch sử điểm. `leaf={false}` khi thẻ không có ô ngày bên trái. */
export function CardListSkeleton({ rows = 4, leaf = true }: { rows?: number; leaf?: boolean }) {
    return (
        <Loading className={styles.list}>
            {times(rows, (row) => (
                <div key={row} className={styles.card}>
                    {leaf && <span className={styles.leaf} />}
                    <span className={styles.lines}>
                        <span className={styles.title} />
                        <span className={styles.line} />
                    </span>
                </div>
            ))}
        </Loading>
    );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
    return (
        <Loading className={styles.table}>
            <div className={styles.tableHead} />
            {times(rows, (row) => (
                <div key={row} className={styles.tableRow}>
                    <span className={styles.title} />
                    <span className={styles.line} />
                    <span className={styles.line} />
                </div>
            ))}
        </Loading>
    );
}

/** Lưới bìa lớp học. */
export function ClassGridSkeleton() {
    return (
        <Loading className={styles.grid}>
            {times(3, (index) => (
                <div key={index} className={styles.classCard}>
                    <div className={styles.cover} />
                    <div className={styles.classFooter}><span className={styles.line} /></div>
                </div>
            ))}
        </Loading>
    );
}

/** Cả trang chi tiết: tiêu đề rồi hai khung nội dung. */
export function PageSkeleton() {
    return (
        <Loading className={styles.page}>
            <div className={styles.lines}>
                <span className={styles.line} />
                <span className={styles.pageTitle} />
            </div>
            <Panels />
        </Loading>
    );
}

/** Hai khung nội dung cạnh nhau; màn hẹp thì xếp dọc. */
export function PanelsSkeleton() {
    return <Loading className={undefined}><Panels /></Loading>;
}

function Panels() {
    return (
        <div className={styles.panels}>
            {times(2, (panel) => (
                <div key={panel} className={styles.panel}>
                    <span className={styles.title} />
                    {times(4, (line) => <span key={line} className={styles.line} />)}
                </div>
            ))}
        </div>
    );
}
