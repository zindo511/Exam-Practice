import { useState } from 'react';
import { Alert, Modal } from 'antd';
import { useMutation } from '@tanstack/react-query';
import { FolderTreeSelect } from './FolderTreeSelect';
import { folderOptions, type ExamFolder } from './folders';
import styles from './MoveDialog.module.css';

/** Giá trị đại diện cho thư mục gốc trong ô chọn (TreeSelect không nhận `null` làm giá trị). */
const ROOT = 0;

type Props = {
    folders: ExamFolder[];
    /** Ví dụ: Chuyển đề "Kiểm tra 15 phút". */
    title: string;
    /** Thư mục đang chứa; chọn lại nó thì không có gì để chuyển. */
    currentId: number | null;
    /** Thư mục được chuyển vào gốc; đề thì không (đề luôn thuộc một thư mục). */
    allowRoot: boolean;
    isDisabled?: (id: number) => boolean;
    onClose: () => void;
    onMove: (targetId: number | null) => Promise<unknown>;
};

/** Chọn thư mục đích trên cây rồi chuyển đề hoặc thư mục. */
export function MoveDialog({ folders, title, currentId, allowRoot, isDisabled, onClose, onMove }: Props) {
    const [target, setTarget] = useState<number | undefined>(undefined);
    const move = useMutation({ mutationFn: onMove, onSuccess: onClose });

    const options = folderOptions(folders, isDisabled);
    const treeData = allowRoot
        ? [{ value: ROOT, title: 'Thư mục gốc', children: options }]
        : options;
    const targetId = target === undefined || target === ROOT ? null : target;
    const unchanged = target === undefined || targetId === currentId;

    return (
        <Modal
            open
            title={title}
            okText="Chuyển"
            cancelText="Hủy"
            okButtonProps={{ disabled: unchanged }}
            confirmLoading={move.isPending}
            onOk={() => move.mutate(targetId)}
            onCancel={onClose}
            mask={{ closable: false }}
        >
            <div className={styles.content}>
                <label htmlFor="move-target" className={styles.label}>Chuyển tới thư mục</label>
                <FolderTreeSelect
                    id="move-target"
                    className={styles.select}
                    size="large"
                    placeholder="Chọn thư mục"
                    treeDefaultExpandAll
                    treeData={treeData}
                    value={target}
                    onChange={(value: number) => setTarget(value)}
                    showSearch
                    treeNodeFilterProp="title"
                />
                {move.error !== null && (
                    <Alert type="error" showIcon title={move.error.message} className={styles.error} />
                )}
            </div>
        </Modal>
    );
}
