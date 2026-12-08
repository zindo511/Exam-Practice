import { useState } from 'react';
import { App, Button, Dropdown, Form, Input, Modal, Radio, type MenuProps } from 'antd';
import { EllipsisOutlined } from '@ant-design/icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Role } from '../auth/api';
import { changeUserRole, changeUserStatus, resetUserPassword, type AdminUser } from './api';
import { ROLE_LABEL } from './format';

type Dialog = 'role' | 'password' | null;

/**
 * Menu "⋯" cuối mỗi dòng người dùng: duyệt hoặc từ chối giáo viên chờ duyệt, khóa và mở khóa, đổi vai trò, đặt
 * lại mật khẩu. Thao tác làm người đó mất quyền truy cập (khóa, từ chối) hỏi xác nhận trước.
 */
export function UserRowActions({ user }: { user: AdminUser }) {
    const { message, modal } = App.useApp();
    const queryClient = useQueryClient();
    const [dialog, setDialog] = useState<Dialog>(null);

    const action = useMutation({
        mutationFn: ({ run }: { run: () => Promise<unknown>; successMessage: string }) => run(),
        onSuccess: (_, { successMessage }) => {
            void queryClient.invalidateQueries({ queryKey: ['admin'] });
            message.success(successMessage);
        },
        onError: (error) => {
            message.error(error.message);
            void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
        },
    });

    function run(task: () => Promise<unknown>, successMessage: string): Promise<unknown> {
        return action.mutateAsync({ run: task, successMessage });
    }

    function confirm(title: string, content: string, okText: string, task: () => Promise<unknown>, successMessage: string): void {
        modal.confirm({
            title,
            content,
            okText,
            okButtonProps: { danger: true },
            cancelText: 'Không',
            onOk: () => run(task, successMessage).catch(() => undefined),
        });
    }

    const name = user.fullName;
    const items: MenuProps['items'] = [];
    if (user.status === 'PENDING') {
        items.push(
            { key: 'approve', label: 'Duyệt', onClick: () => void run(() => changeUserStatus(user.id, 'approve'), `Đã duyệt ${name}`).catch(() => undefined) },
            {
                key: 'reject',
                label: 'Từ chối',
                danger: true,
                onClick: () => confirm(
                    `Từ chối ${name}?`,
                    'Tài khoản bị khóa, không đăng nhập được. Có thể mở khóa lại sau.',
                    'Từ chối',
                    () => changeUserStatus(user.id, 'reject'),
                    `Đã từ chối ${name}`,
                ),
            },
        );
    }
    if (user.status === 'ACTIVE') {
        items.push({
            key: 'lock',
            label: 'Khóa tài khoản',
            danger: true,
            onClick: () => confirm(
                `Khóa tài khoản ${name}?`,
                'Người này bị đăng xuất khỏi mọi thiết bị và không đăng nhập được tới khi mở khóa.',
                'Khóa',
                () => changeUserStatus(user.id, 'lock'),
                `Đã khóa ${name}`,
            ),
        });
    }
    if (user.status === 'LOCKED') {
        items.push({ key: 'unlock', label: 'Mở khóa', onClick: () => void run(() => changeUserStatus(user.id, 'unlock'), `Đã mở khóa ${name}`).catch(() => undefined) });
    }
    items.push(
        { type: 'divider' },
        { key: 'role', label: 'Đổi vai trò', onClick: () => setDialog('role') },
        { key: 'password', label: 'Đặt lại mật khẩu', onClick: () => setDialog('password') },
    );

    return (
        <>
            <Dropdown menu={{ items }} trigger={['click']} placement="bottomRight">
                <Button type="text" icon={<EllipsisOutlined />} aria-label={`Thao tác với ${name}`} loading={action.isPending} />
            </Dropdown>
            {dialog === 'role' && (
                <ChangeRoleDialog
                    user={user}
                    onClose={() => setDialog(null)}
                    onSubmit={(role) => run(() => changeUserRole(user.id, role), `Đã đổi ${name} thành ${ROLE_LABEL[role].toLowerCase()}`)}
                />
            )}
            {dialog === 'password' && (
                <ResetPasswordDialog
                    user={user}
                    onClose={() => setDialog(null)}
                    onSubmit={(password) => run(() => resetUserPassword(user.id, password), `Đã đặt lại mật khẩu cho ${name}`)}
                />
            )}
        </>
    );
}

type DialogProps<T> = { user: AdminUser; onClose: () => void; onSubmit: (value: T) => Promise<unknown> };

function ChangeRoleDialog({ user, onClose, onSubmit }: DialogProps<Role>) {
    const [role, setRole] = useState<Role>(user.role);
    const [saving, setSaving] = useState(false);

    function submit(): void {
        setSaving(true);
        onSubmit(role).then(onClose, () => setSaving(false));
    }

    return (
        <Modal
            open
            title={`Đổi vai trò của ${user.fullName}`}
            okText="Lưu"
            cancelText="Hủy"
            okButtonProps={{ disabled: role === user.role }}
            confirmLoading={saving}
            onOk={submit}
            onCancel={onClose}
        >
            <Radio.Group
                value={role}
                onChange={(e) => setRole(e.target.value)}
                options={(['STUDENT', 'TEACHER', 'ADMIN'] as const).map((value) => ({ value, label: ROLE_LABEL[value] }))}
            />
            <p>Người này phải đăng nhập lại để dùng vai trò mới.</p>
        </Modal>
    );
}

type PasswordFields = { password: string; confirmPassword: string };

function ResetPasswordDialog({ user, onClose, onSubmit }: DialogProps<string>) {
    const [form] = Form.useForm<PasswordFields>();
    const [saving, setSaving] = useState(false);

    function submit({ password }: PasswordFields): void {
        setSaving(true);
        onSubmit(password).then(onClose, () => setSaving(false));
    }

    return (
        <Modal
            open
            title={`Đặt lại mật khẩu cho ${user.fullName}`}
            okText="Đặt mật khẩu"
            cancelText="Hủy"
            confirmLoading={saving}
            onOk={() => form.submit()}
            onCancel={onClose}
        >
            <Form form={form} layout="vertical" requiredMark={false} onFinish={submit}>
                <Form.Item
                    label="Mật khẩu mới"
                    name="password"
                    extra="Người này bị đăng xuất khỏi mọi thiết bị. Báo cho họ mật khẩu mới qua kênh an toàn."
                    rules={[
                        { required: true, message: 'Nhập mật khẩu mới' },
                        { min: 8, max: 72, message: 'Phải dài từ 8 đến 72 ký tự' },
                    ]}
                >
                    <Input.Password autoComplete="new-password" placeholder="Tối thiểu 8 ký tự" />
                </Form.Item>
                <Form.Item
                    label="Nhập lại mật khẩu"
                    name="confirmPassword"
                    dependencies={['password']}
                    rules={[
                        { required: true, message: 'Nhập lại mật khẩu' },
                        ({ getFieldValue }) => ({
                            validator: (_, value) => (!value || value === getFieldValue('password')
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
