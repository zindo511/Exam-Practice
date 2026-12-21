import { Alert, Form, Input, Modal } from 'antd';
import { useMutation } from '@tanstack/react-query';
import { createClassroom, MAX_NAME_LENGTH, renameClassroom, type Classroom } from './api';

type Props = {
    /** Lớp cần đổi tên; bỏ trống là tạo lớp mới. */
    classroom?: Classroom;
    onClose: () => void;
    onDone: (classroom: Classroom) => void;
};

type Values = { name: string };

export function ClassroomNameDialog({ classroom, onClose, onDone }: Props) {
    const [form] = Form.useForm<Values>();
    const creating = classroom === undefined;
    const save = useMutation({
        mutationFn: ({ name }: Values) => (classroom === undefined
            ? createClassroom(name.trim())
            : renameClassroom(classroom.id, name.trim())),
        onSuccess: onDone,
    });

    return (
        <Modal
            open
            title={creating ? 'Tạo lớp học' : 'Đổi tên lớp'}
            okText={creating ? 'Tạo lớp' : 'Lưu'}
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
                initialValues={{ name: classroom?.name ?? '' }}
                // Sửa tên thì bỏ lỗi cũ, để không tưởng tên mới cũng trùng.
                onValuesChange={() => save.reset()}
                onFinish={(values) => {
                    if (!save.isPending) {
                        save.mutate(values);
                    }
                }}
            >
                <Form.Item
                    name="name"
                    label="Tên lớp"
                    extra={creating ? 'Hệ thống sinh mã lớp để bạn gửi cho học sinh.' : undefined}
                    rules={[
                        { required: true, whitespace: true, message: 'Nhập tên lớp' },
                        { max: MAX_NAME_LENGTH, message: `Tối đa ${MAX_NAME_LENGTH} ký tự` },
                    ]}
                >
                    {/* Form chỉ có một ô nên Enter đã tự gửi form; thêm onPressEnter sẽ gửi hai lần. */}
                    <Input autoFocus placeholder="Ví dụ: Toán 10A1" />
                </Form.Item>
                {save.error !== null && <Alert role="alert" type="error" showIcon title={save.error.message} />}
            </Form>
        </Modal>
    );
}
