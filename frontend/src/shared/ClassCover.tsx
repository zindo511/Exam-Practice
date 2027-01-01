import { ViewTransition, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useAppearance } from './appearance/AppearanceProvider';
import { SeasonMotif } from './appearance/SeasonMotif';
import styles from './ClassCover.module.css';
import { MovingTitle } from './transitions';

const COVERS = [styles.cover0, styles.cover1, styles.cover2, styles.cover3, styles.cover4];

/** Màu bìa theo ID nên lớp nào cũng giữ một màu ở mọi trang, với cả giáo viên và học sinh. */
function coverClass(id: number): string {
    return COVERS[id % COVERS.length]!;
}

/** Tên hiệu ứng chuyển trang (transitions.tsx): thẻ lớp trong danh sách và đầu trang lớp là cùng một thứ. */
export function classTitleName(id: number): string {
    return `class-title-${id}`;
}

function classCoverName(id: number): string {
    return `class-cover-${id}`;
}

/** Họa tiết của mùa dán ở góc bìa. Màu bìa không đổi theo mùa vì dùng để nhận ra lớp. */
function SeasonSticker({ size }: { size: number }) {
    const { season } = useAppearance();
    return season === null ? null : <SeasonMotif season={season} size={size} className={styles.sticker} />;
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
            <ViewTransition name={classCoverName(id)} share="cover-close" default="none">
                <div className={styles.cover}>
                    <div className={styles.label}>
                        <h2 className={styles.name}>
                            {to === undefined ? name : (
                                <Link to={to} className={styles.link}>
                                    <MovingTitle name={classTitleName(id)}>{name}</MovingTitle>
                                </Link>
                            )}
                        </h2>
                        {detail !== undefined && <div className={styles.detail}>{detail}</div>}
                    </div>
                    <SeasonSticker size={24} />
                </div>
            </ViewTransition>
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
        <ViewTransition name={classCoverName(id)} share="cover-open" default="none">
            <div className={`${styles.banner} ${coverClass(id)}`}>
                <div className={styles.label}>
                    <h1 className={styles.name}>
                        <MovingTitle name={classTitleName(id)}>{name}</MovingTitle>
                    </h1>
                    {detail !== undefined && <div className={styles.detail}>{detail}</div>}
                </div>
                <SeasonSticker size={36} />
            </div>
        </ViewTransition>
    );
}
