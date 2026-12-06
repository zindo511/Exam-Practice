import { useEffect, useState, type Key } from 'react';
import { Button, Tree, Typography, type TreeDataNode } from 'antd';
import { AppstoreOutlined, FolderOpenOutlined, FolderOutlined, PlusOutlined } from '@ant-design/icons';
import { childrenOf, pathOf, totalExamCount, type ExamFolder } from './folders';
import styles from './ExamListPage.module.css';

type Props = {
    folders: ExamFolder[];
    /** `null` là "Thư mục gốc". */
    selectedId: number | null;
    onSelect: (id: number | null) => void;
    onCreate: () => void;
};

/** Cây thư mục bên trái trang Đề thi; số bên phải là tổng số đề, tính cả thư mục con. */
export function FolderNav({ folders, selectedId, onSelect, onCreate }: Props) {
    const [expanded, setExpanded] = useState<Key[]>([]);

    // Mở sẵn các thư mục cha của thư mục đang chọn (vào thẳng bằng link, hoặc chọn từ thẻ thư mục con).
    useEffect(() => {
        const ancestors = pathOf(folders, selectedId).slice(0, -1).map((folder) => folder.id);
        setExpanded((current) => [...new Set([...current, ...ancestors])]);
    }, [folders, selectedId]);

    function toNodes(parentId: number | null): TreeDataNode[] {
        return childrenOf(folders, parentId).map((folder) => ({
            key: folder.id,
            icon: ({ expanded: open }: { expanded?: boolean }) => (open ? <FolderOpenOutlined /> : <FolderOutlined />),
            title: (
                <span className={styles.nodeTitle}>
                    {/* Tên dài bị cắt "…": trỏ chuột vào thì hiện tên đầy đủ (chỉ khi bị cắt). */}
                    <Typography.Text className={styles.nodeName} ellipsis={{ tooltip: folder.name }}>
                        {folder.name}
                    </Typography.Text>
                    <span className={styles.nodeCount}>{totalExamCount(folders, folder.id)}</span>
                </span>
            ),
            children: toNodes(folder.id),
        }));
    }

    return (
        <nav aria-label="Thư mục đề" className={styles.nav}>
            <div className={styles.navHeader}>
                <span className={styles.navTitle}>Thư mục</span>
                <Button
                    type="text"
                    size="small"
                    icon={<PlusOutlined />}
                    aria-label="Tạo thư mục ở gốc"
                    title="Tạo thư mục ở gốc"
                    onClick={onCreate}
                />
            </div>
            <button
                type="button"
                className={`${styles.allFolders} ${selectedId === null ? styles.allFoldersActive : ''}`}
                aria-current={selectedId === null ? 'page' : undefined}
                onClick={() => onSelect(null)}
            >
                <AppstoreOutlined aria-hidden="true" /> Thư mục gốc
            </button>
            {folders.length > 0 && (
                <Tree
                    blockNode
                    showIcon
                    className={styles.tree}
                    treeData={toNodes(null)}
                    selectedKeys={selectedId === null ? [] : [selectedId]}
                    expandedKeys={expanded}
                    onExpand={(keys) => setExpanded(keys)}
                    onSelect={(_, info) => onSelect(Number(info.node.key))}
                />
            )}
        </nav>
    );
}
