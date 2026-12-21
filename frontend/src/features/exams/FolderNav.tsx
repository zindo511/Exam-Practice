import { useEffect, useState } from 'react';
import { Button, Typography } from 'antd';
import type { TooltipProps } from 'antd';
import { AppstoreOutlined, DownOutlined, FolderOpenOutlined, FolderOutlined, PlusOutlined } from '@ant-design/icons';
import { childrenOf, pathOf, totalExamCount, type ExamFolder } from './folders';
import styles from '../../shared/sideNav.module.css';

type Props = {
    folders: ExamFolder[];
    /** `null` là "Thư mục gốc". */
    selectedId: number | null;
    onSelect: (id: number | null) => void;
    onCreate: () => void;
};

/** Tooltip tên đầy đủ: hộp xám nhỏ, không mũi tên, hiện ngay dưới hàng. */
function nameTooltip(name: string): TooltipProps {
    return {
        title: name,
        placement: 'bottomLeft',
        arrow: false,
        color: 'rgba(60, 64, 67, 0.92)',
        mouseEnterDelay: 0.3,
        classNames: { root: styles.navTooltip },
    };
}

/**
 * Cây thư mục bên trái trang Đề thi; số bên phải là tổng số đề, tính cả thư mục con. Mỗi thư mục là một hàng bo tròn,
 * thư mục có con thì có nút mũi tên bên phải để mở/đóng, các thư mục con thụt vào và nối bằng đường kẻ dọc.
 */
export function FolderNav({ folders, selectedId, onSelect, onCreate }: Props) {
    const [expanded, setExpanded] = useState<Set<number>>(new Set());

    // Mở sẵn các thư mục cha của thư mục đang chọn (vào thẳng bằng link, hoặc chọn từ thẻ thư mục con).
    useEffect(() => {
        const ancestors = pathOf(folders, selectedId).slice(0, -1).map((folder) => folder.id);
        setExpanded((current) => new Set([...current, ...ancestors]));
    }, [folders, selectedId]);

    function toggle(id: number) {
        setExpanded((current) => {
            const next = new Set(current);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    }

    function renderLevel(parentId: number | null) {
        const level = childrenOf(folders, parentId);
        if (level.length === 0) {
            return null;
        }
        return (
            <ul className={parentId === null ? styles.treeRoot : styles.treeChildren}>
                {level.map((folder) => {
                    const hasChildren = childrenOf(folders, folder.id).length > 0;
                    const open = hasChildren && expanded.has(folder.id);
                    const active = folder.id === selectedId;
                    return (
                        <li key={folder.id}>
                            <div className={active ? styles.treeRowActive : styles.treeRow}>
                                <button
                                    type="button"
                                    className={styles.treeItem}
                                    aria-current={active ? 'page' : undefined}
                                    onClick={() => onSelect(folder.id)}
                                >
                                    <span aria-hidden="true" className={styles.treeIcon}>
                                        {open ? <FolderOpenOutlined /> : <FolderOutlined />}
                                    </span>
                                    {/* Tên dài bị cắt "…": trỏ chuột vào thì hiện tên đầy đủ (chỉ khi bị cắt). */}
                                    <Typography.Text className={styles.nodeName} ellipsis={{ tooltip: nameTooltip(folder.name) }}>
                                        {folder.name}
                                    </Typography.Text>
                                    <span className={styles.nodeCount}>{totalExamCount(folders, folder.id)}</span>
                                </button>
                                {hasChildren && (
                                    <button
                                        type="button"
                                        className={open ? styles.treeToggleOpen : styles.treeToggle}
                                        aria-expanded={open}
                                        aria-label={`${open ? 'Thu gọn' : 'Mở'} thư mục ${folder.name}`}
                                        onClick={() => toggle(folder.id)}
                                    >
                                        <DownOutlined aria-hidden="true" />
                                    </button>
                                )}
                            </div>
                            {open && renderLevel(folder.id)}
                        </li>
                    );
                })}
            </ul>
        );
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
                className={selectedId === null ? styles.allFoldersActive : styles.allFolders}
                aria-current={selectedId === null ? 'page' : undefined}
                onClick={() => onSelect(null)}
            >
                <span aria-hidden="true" className={styles.treeIcon}><AppstoreOutlined /></span>
                Thư mục gốc
            </button>
            {renderLevel(null)}
        </nav>
    );
}
