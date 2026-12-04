import type { TdHTMLAttributes } from 'react';
import styles from './cardTable.module.css';

/**
 * Bảng của Ant Design hiện thành thẻ trên màn hẹp (dưới 768px): mỗi dòng là một thẻ, mỗi ô xuống dòng kèm
 * nhãn cột nhỏ phía trên, thay vì phải cuộn ngang và không thấy các cột bên phải.
 *
 * Dùng: thêm `cardTableClass` vào `className` của Table, và `...labelCell('Tên cột')` vào từng cột.
 */
export const cardTableClass = styles.cardTable;

/** Nhãn cột hiện trong thẻ; cột đầu (tên) thường bỏ nhãn cho gọn. */
export function labelCell(label: string): { onCell: () => TdHTMLAttributes<HTMLTableCellElement> } {
    return { onCell: () => ({ 'data-label': label } as TdHTMLAttributes<HTMLTableCellElement>) };
}
