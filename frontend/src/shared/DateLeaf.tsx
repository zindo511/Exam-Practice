import styles from './DateLeaf.module.css';

type Props = {
    iso: string;
    /** Kỳ thi đang mở: tờ lịch đổi sang màu chính. */
    live?: boolean;
};

/** Ô ngày kiểu tờ lịch ở đầu thẻ kỳ thi. Ẩn với trình đọc màn hình, vì dòng giờ bên cạnh đã có ngày. */
export function DateLeaf({ iso, live = false }: Props) {
    const date = new Date(iso);
    return (
        <div aria-hidden="true" className={live ? styles.live : styles.leaf}>
            <div className={styles.month}>Tháng {date.getMonth() + 1}</div>
            <div className={styles.day}>{date.getDate()}</div>
        </div>
    );
}
