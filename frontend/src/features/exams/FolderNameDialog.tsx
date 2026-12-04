import { Alert, Form, Input, Modal } from 'antd';
import { useMutation } from '@tanstack/react-query';
import { createFolder, pathLabel, updateFolder, type ExamFolder } from './folders';

/** Tạo thư mục trong `parentId` (`null` là gốc), hoặc đổi tên thư mục có sẵn. */
export type FolderNameTarget =
    | { kind: 'create'; parentId: number | null }
    | { kind: 'rename'; folder: ExamFolder };

type Props = {
    folders: ExamFolder[];
    target: FolderNameTarget;
    onClose: () => void;
    onDone: (folder: ExamFolder) => void;
};

type Values = { name: string };

export function FolderNameDialog({ folders, target, onClose, onDone }: Props) {
    const [form] = Form.useForm<Values>();
    const save = useMutation({
        mutationFn: ({ name }: Values) => (target.kind === 'create'
            ? createFolder({ name: name.trim(), parentId: target.parentId })
            : updateFolder(target.folder.id, { name: name.trim(), parentId: target.folder.parentId })),
        onSuccess: onDone,
    });

    const creating = target.kind === 'create';
    const parentPath = creating && target.parentId !== null ? pathLabel(folders, target.parentId) : null;

    return (
        <Modal
            open
            title={creating ? 'Thư mục mới' : 'Đổi tên thư mục'}
            okText={creating ? 'Tạo thư mục' : 'Lưu'}
            cancelText="Hủy"
            confirmLoading={save.isPending}
            onOk={() => form.submit()}
            onCancel={onClose}
            mask={{ closable: false }}
        >
            <Form<Values>
                form={form}
                layout="vertical"
                requiredMark={false}
                initialValues={{ name: creating ? '' : target.folder.name }}
                onFinish={(values) => {
                    if (!save.isPending) {
                        save.mutate(values);
                    }
                }}
            >
                <Form.Item
                    name="name"
                    label="Tên thư mục"
                    extra={parentPath === null ? undefined : `Nằm trong: ${parentPath}`}
                    rules={[
                        { required: true, whitespace: true, message: 'Nhập tên thư mục' },
                        { max: 100, message: 'Tối đa 100 ký tự' },
                    ]}
                >
                    {/* Form chỉ có một ô nên Enter đã tự gửi form; thêm onPressEnter sẽ gửi hai lần. */}
                    <Input autoFocus placeholder="Ví dụ: Lớp 10A1, Học kỳ 1" />
                </Form.Item>
                {save.error !== null && <Alert type="error" showIcon title={save.error.message} />}
            </Form>
        </Modal>
    );
}
