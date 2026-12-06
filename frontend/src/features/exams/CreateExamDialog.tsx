import { Alert, Form, Input, InputNumber, Modal } from 'antd';
import { useMutation } from '@tanstack/react-query';
import { createExam, type Exam, type NewExamInput } from './api';
import { FolderTreeSelect } from './FolderTreeSelect';
import { folderOptions, type ExamFolder } from './folders';

type Props = {
    folders: ExamFolder[];
    /** Thư mục đang mở; đề mới mặc định vào đây. */
    defaultFolderId: number | null;
    onClose: () => void;
    onCreated: (exam: Exam) => void;
};

/** Tạo đề mới cần tên, thời lượng và thư mục (ADR-0028); câu hỏi thêm ở màn soạn đề. */
export function CreateExamDialog({ folders, defaultFolderId, onClose, onCreated }: Props) {
    const [form] = Form.useForm<NewExamInput>();
    const create = useMutation({
        mutationFn: (input: NewExamInput) => createExam({ ...input, title: input.title.trim() }),
        onSuccess: onCreated,
    });

    return (
        <Modal
            open
            title="Tạo đề"
            okText="Tạo đề"
            cancelText="Hủy"
            confirmLoading={create.isPending}
            onOk={() => form.submit()}
            onCancel={onClose}
            mask={{ closable: false }}
        >
            <Form<NewExamInput>
                form={form}
                layout="vertical"
                requiredMark={false}
                initialValues={{ durationMinutes: 45, folderId: defaultFolderId ?? undefined }}
                onFinish={(input) => create.mutate(input)}
            >
                <Form.Item
                    name="title"
                    label="Tên đề"
                    rules={[
                        { required: true, whitespace: true, message: 'Nhập tên đề' },
                        { max: 200, message: 'Tối đa 200 ký tự' },
                    ]}
                >
                    <Input autoFocus onPressEnter={() => form.submit()} />
                </Form.Item>
                <Form.Item
                    name="folderId"
                    label="Thư mục"
                    rules={[{ required: true, message: 'Chọn thư mục chứa đề' }]}
                >
                    <FolderTreeSelect
                        placeholder="Chọn thư mục"
                        treeDefaultExpandAll
                        treeData={folderOptions(folders)}
                        showSearch
                        treeNodeFilterProp="title"
                    />
                </Form.Item>
                <Form.Item
                    name="durationMinutes"
                    label="Thời lượng (phút)"
                    rules={[{ required: true, message: 'Nhập thời lượng' }]}
                >
                    <InputNumber min={1} max={300} precision={0} onPressEnter={() => form.submit()} />
                </Form.Item>
                {create.error !== null && <Alert type="error" showIcon title={create.error.message} />}
            </Form>
        </Modal>
    );
}
