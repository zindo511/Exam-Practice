import { App, Form, Input, Modal } from 'antd';
import { useMutation } from '@tanstack/react-query';
import { ApiError } from '../../shared/http';
import { updateProfile } from './api';
import { useAuth } from './AuthContext';

type Fields = { fullName: string };

/** Hộp cập nhật họ tên hiển thị, mở từ thẻ tài khoản ở mọi khung trang. */
export function EditProfileDialog({ onClose }: { onClose: () => void }) {
    const { message } = App.useApp();
    const { user, updateUser } = useAuth();
    const [form] = Form.useForm<Fields>();

    const submit = useMutation({
        mutationFn: ({ fullName }: Fields) => updateProfile(fullName.trim()),
        onSuccess: (updated) => {
            updateUser(updated);
            message.success('Đã cập nhật họ tên.');
            onClose();
        },
        onError: (error) => {
            const fieldError = error instanceof ApiError
                ? error.errors.find(({ field }) => field === 'fullName')
                : undefined;
            if (fieldError !== undefined) {
                form.setFields([{ name: 'fullName', errors: [fieldError.message] }]);
                return;
            }
            message.error(error.message);
        },
    });

    return (
        <Modal
            open
            title="Cập nhật họ tên"
            okText="Lưu thay đổi"
            cancelText="Hủy"
            confirmLoading={submit.isPending}
            onOk={() => form.submit()}
            onCancel={onClose}
        >
            <Form
                form={form}
                layout="vertical"
                requiredMark={false}
                initialValues={{ fullName: user?.fullName ?? '' }}
                onFinish={(values) => submit.mutate(values)}
            >
                <Form.Item label="Tên đăng nhập" extra="Tên đăng nhập không thể thay đổi.">
                    <Input value={user?.username ?? ''} disabled />
                </Form.Item>
                <Form.Item
                    label="Họ và tên"
                    name="fullName"
                    rules={[
                        { required: true, whitespace: true, message: 'Nhập họ và tên' },
                        { max: 100, message: 'Tối đa 100 ký tự' },
                    ]}
                >
                    <Input autoComplete="name" maxLength={100} placeholder="Nguyễn Văn A" autoFocus />
                </Form.Item>
            </Form>
        </Modal>
    );
}
