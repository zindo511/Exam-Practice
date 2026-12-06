import { TreeSelect, Typography, type TreeSelectProps } from 'antd';
import styles from './FolderTreeSelect.module.css';

type Props = Omit<TreeSelectProps, 'treeTitleRender' | 'classNames'>;

/**
 * Ô chọn thư mục dùng chung (tạo đề, chuyển đề, tạo kỳ thi). Tên thư mục trong danh sách chỉ một dòng; tên dài bị
 * cắt "…" và trỏ chuột vào thì hiện tên đầy đủ, giống cây thư mục ở màn Đề thi.
 */
export function FolderTreeSelect(props: Props) {
    return (
        <TreeSelect
            {...props}
            classNames={{ popup: { root: styles.popup } }}
            treeTitleRender={(node: { title?: unknown }) => {
                const title = String(node.title ?? '');
                return (
                    <Typography.Text className={styles.title} ellipsis={{ tooltip: { title, placement: 'right' } }}>
                        {title}
                    </Typography.Text>
                );
            }}
        />
    );
}
