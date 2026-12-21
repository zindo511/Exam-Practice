import type { ReactNode } from 'react';
import { Link } from 'react-router';
import styles from './ClassCover.module.css';

const COVERS = [styles.cover0, styles.cover1, styles.cover2, styles.cover3, styles.cover4];

/** Màu bìa theo ID nên lớp nào cũng giữ một màu ở mọi trang, với cả giáo viên và học sinh. */
function coverClass(id: number): string {
    return COVERS[id % COVERS.length]!;
}

type CardProps = {
    id: number;
    name: string;
    /** Dòng dưới tên trên nhãn vở, ví dụ tên giáo viên hoặc số học sinh. */
    detail?: ReactNode;
    /** Bấm vào đâu trên thẻ cũng mở; bỏ trống là chưa mở được. */
    to?: string;
    /** Lớp chưa dùng được hoặc đã lưu trữ: bìa nhạt màu. */
    muted?: boolean;
    /** Phần chân thẻ: trạng thái và nút thao tác. */
    children?: ReactNode;
};

/** Thẻ một lớp trong lưới, hình quyển vở dán nhãn. Đặt trong `ClassGrid`. */
export function ClassCard({ id, name, detail, to, muted = false, children }: CardProps) {
    return (
        <li className={`${styles.card} ${coverClass(id)} ${muted ? styles.muted : ''}`}>
            <div className={styles.cover}>
                <div className={styles.label}>
                    <h2 className={styles.name}>
                        {to === undefined ? name : <Link to={to} className={styles.link}>{name}</Link>}
                    </h2>
                    {detail !== undefined && <div className={styles.detail}>{detail}</div>}
                </div>
            </div>
            {children !== undefined && <div className={styles.footer}>{children}</div>}
        </li>
    );
}

export function ClassGrid({ children }: { children: ReactNode }) {
    return <ul className={styles.grid}>{children}</ul>;
}

/** Bìa lớp ở đầu trang của học sinh, tên lớp là tiêu đề trang. */
export function ClassBanner({ id, name, detail }: Pick<CardProps, 'id' | 'name' | 'detail'>) {
    return (
        <div className={`${styles.banner} ${coverClass(id)}`}>
            <div className={styles.label}>
                <h1 className={styles.name}>{name}</h1>
                {detail !== undefined && <div className={styles.detail}>{detail}</div>}
            </div>
        </div>
    );
}
