import type { ReactNode } from 'react';
import styles from './StatusTag.module.css';

/** Xanh dương nhạt: sắp tới; xanh lá: đang diễn ra, dùng được; vàng: cần để ý; đỏ: hủy, tài khoản khóa, sắp hết giờ; xám: đã xong, ghi chú. */
export type StatusTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

type Props = {
    tone: StatusTone;
    /** Thay cho chấm tròn; `null` thì chỉ có chữ, dùng cho ghi chú không phải trạng thái. */
    icon?: ReactNode;
    children: ReactNode;
};

/** Nhãn trạng thái dùng chung cho kỳ thi, bài làm, lớp và tài khoản. */
export function StatusTag({ tone, icon = <span aria-hidden="true" className={styles.dot} />, children }: Props) {
    return <span className={styles[tone]}>{icon}{children}</span>;
}
