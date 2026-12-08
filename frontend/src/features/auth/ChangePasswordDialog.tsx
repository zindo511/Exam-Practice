import { App, Form, Input, Modal } from 'antd';
import { useMutation } from '@tanstack/react-query';
import { ApiError } from '../../shared/http';
import { changePassword } from './api';

type Fields = { currentPassword: string; newPassword: string; confirmPassword: string };

const FIELDS: (keyof Fields)[] = ['currentPassword', 'newPassword'];

/** Hộp tự đổi mật khẩu, mở từ thẻ tài khoản ở mọi khung trang. */
export function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
    const { message } = App.useApp();
    const [form] = Form.useForm<Fields>();

    const submit = useMutation({
        mutationFn: ({ currentPassword, newPassword }: Fields) => changePassword(currentPassword, newPassword),
        onSuccess: () => {
            message.success('Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.');
            onClose();
        },
        onError: (error) => {
            if (error instanceof ApiError && error.code === 'WRONG_PASSWORD') {
                form.setFields([{ name: 'currentPassword', errors: [error.message] }]);
                return;
            }
            const fieldErrors = error instanceof ApiError
                ? error.errors.filter(({ field }) => FIELDS.includes(field as keyof Fields))
                : [];
            if (fieldErrors.length === 0) {
                message.error(error.message);
                return;
            }
            form.setFields(fieldErrors.map(({ field, message: text }) => ({ name: field as keyof Fields, errors: [text] })));
        },
    });

    return (
        <Modal
            open
            title="Đổi mật khẩu"
            okText="Đổi mật khẩu"
            cancelText="Hủy"
            confirmLoading={submit.isPending}
            onOk={() => form.submit()}
            onCancel={onClose}
        >
            <Form form={form} layout="vertical" requiredMark={false} onFinish={(values) => submit.mutate(values)}>
                <Form.Item
                    label="Mật khẩu hiện tại"
                    name="currentPassword"
                    rules={[{ required: true, message: 'Nhập mật khẩu hiện tại' }]}
                >
                    <Input.Password autoComplete="current-password" autoFocus />
                </Form.Item>
                <Form.Item
                    label="Mật khẩu mới"
                    name="newPassword"
                    extra="Các thiết bị khác đang đăng nhập sẽ bị đăng xuất."
                    rules={[
                        { required: true, message: 'Nhập mật khẩu mới' },
                        { min: 8, max: 72, message: 'Phải dài từ 8 đến 72 ký tự' },
                    ]}
                >
                    <Input.Password autoComplete="new-password" placeholder="Tối thiểu 8 ký tự" />
                </Form.Item>
                <Form.Item
                    label="Nhập lại mật khẩu mới"
                    name="confirmPassword"
                    dependencies={['newPassword']}
                    rules={[
                        { required: true, message: 'Nhập lại mật khẩu mới' },
                        ({ getFieldValue }) => ({
                            validator: (_, value) => (!value || value === getFieldValue('newPassword')
                                ? Promise.resolve()
                                : Promise.reject(new Error('Mật khẩu nhập lại không khớp'))),
                        }),
                    ]}
                >
                    <Input.Password autoComplete="new-password" />
                </Form.Item>
            </Form>
        </Modal>
    );
}
