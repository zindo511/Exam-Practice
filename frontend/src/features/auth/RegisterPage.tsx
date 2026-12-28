import { useState } from 'react';
import { Alert, Button, Form, Input, Radio, Typography } from 'antd';
import { ClockCircleOutlined } from '@ant-design/icons';
import { useMutation } from '@tanstack/react-query';
import { Link, Navigate, useSearchParams } from 'react-router';
import { BrandLogo } from '../../shared/BrandLogo';
import { FullPageSpin } from '../../shared/CenteredPage';
import { ApiError } from '../../shared/http';
import { StatusView } from '../../shared/StatusView';
import { SeasonScene } from '../../shared/appearance/SeasonScene';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { register, type RegisterForm } from './api';
import { useAuth } from './AuthContext';
import styles from './AuthPage.module.css';
import { safeNext, withNext } from './nextPath';
import { HOME } from './RequireRole';

type Fields = RegisterForm & { confirmPassword: string };

const FIELDS: (keyof RegisterForm)[] = ['role', 'fullName', 'username', 'password'];

export function RegisterPage() {
    useDocumentTitle('Đăng ký');
    const { user, hasToken, error, login } = useAuth();
    // Mở từ link tham gia kỳ thi thì đăng nhập xong quay lại link đó.
    const [searchParams] = useSearchParams();
    const next = safeNext(searchParams.get('next'));
    const [form] = Form.useForm<Fields>();
    const [pending, setPending] = useState(false);

    /**
     * Tạo tài khoản rồi đăng nhập luôn, để người dùng không phải gõ lại. Giáo viên phải chờ admin duyệt
     * (ADR-0030) nên chỉ báo đã gửi đăng ký.
     */
    const submit = useMutation({
        mutationFn: async ({ role, fullName, username, password }: Fields) => {
            const created = await register({ role, fullName, username, password });
            if (created.status === 'PENDING') {
                setPending(true);
                return;
            }
            try {
                await login(username, password);
            } catch {
                throw new Error('Đã tạo tài khoản nhưng chưa đăng nhập được. Mở màn đăng nhập để vào.');
            }
        },
        onError: (error) => showOnFields(error),
    });

    /** Lỗi của từng ô thì hiện dưới ô đó; lỗi khác hiện ở khung chung. */
    function showOnFields(error: Error): void {
        if (!(error instanceof ApiError)) {
            return;
        }
        if (error.code === 'USERNAME_TAKEN') {
            form.setFields([{ name: 'username', errors: [error.message] }]);
        }
        for (const { field, message } of error.errors) {
            if (FIELDS.includes(field as keyof RegisterForm)) {
                form.setFields([{ name: field as keyof RegisterForm, errors: [message] }]);
            }
        }
    }

    const generalError = submit.error !== null
        && !(submit.error instanceof ApiError
            && (submit.error.code === 'USERNAME_TAKEN' || submit.error.code === 'VALIDATION_FAILED'));

    if (user !== null) {
        return <Navigate to={next ?? HOME[user.role]} replace />;
    }
    if (hasToken && error === null) {
        return <FullPageSpin />;
    }
    if (pending) {
        return (
            <StatusView
                icon={<ClockCircleOutlined />}
                title="Đã gửi đăng ký"
                subTitle="Tài khoản giáo viên cần quản trị viên duyệt trước khi dùng. Khi được duyệt, bạn đăng nhập bằng tên đăng nhập và mật khẩu vừa tạo."
                actionLabel="Về màn đăng nhập"
                to={withNext('/login', next)}
            />
        );
    }

    return (
        <div className={styles.shell}>
            <SeasonScene />
            <div className={styles.brand}>
                <BrandLogo size="md" />
            </div>
            <main className={styles.cardWide}>
                <div className={styles.cardHead}>
                    <Typography.Title level={1} className={styles.title}>Tạo tài khoản</Typography.Title>
                    <p className={styles.subtitle}>Chọn vai trò và điền thông tin để bắt đầu sử dụng.</p>
                </div>
                <Form<Fields>
                    form={form}
                    layout="vertical"
                    size="large"
                    requiredMark={false}
                    initialValues={{ role: 'STUDENT' }}
                    onFinish={(fields) => submit.mutate(fields)}
                >
                    <Form.Item name="role" label="Bạn là">
                        <Radio.Group
                            block
                            optionType="button"
                            buttonStyle="solid"
                            options={[
                                { value: 'STUDENT', label: 'Học sinh' },
                                { value: 'TEACHER', label: 'Giáo viên' },
                            ]}
                        />
                    </Form.Item>
                    <Form.Item noStyle shouldUpdate={(prev, cur) => prev.role !== cur.role}>
                        {({ getFieldValue }) => getFieldValue('role') === 'TEACHER' && (
                            <Form.Item>
                                <Alert type="info" showIcon title="Tài khoản giáo viên cần quản trị viên duyệt trước khi dùng." />
                            </Form.Item>
                        )}
                    </Form.Item>
                    <div className={styles.fieldRow}>
                        <Form.Item
                            name="fullName"
                            label="Họ và tên"
                            rules={[
                                { required: true, whitespace: true, message: 'Nhập họ và tên' },
                                { max: 100, message: 'Tối đa 100 ký tự' },
                            ]}
                        >
                            <Input autoComplete="name" placeholder="Nguyễn Văn A" />
                        </Form.Item>
                        <Form.Item
                            name="username"
                            label="Tên đăng nhập"
                            extra="3–50 ký tự: chữ không dấu, số, . _ -"
                            rules={[
                                { required: true, message: 'Nhập tên đăng nhập' },
                                { min: 3, max: 50, message: 'Từ 3 đến 50 ký tự' },
                                { pattern: /^[A-Za-z0-9._-]+$/, message: 'Chỉ dùng chữ không dấu, chữ số, dấu chấm, gạch dưới, gạch ngang' },
                            ]}
                        >
                            <Input autoComplete="username" placeholder="nguyenvana" />
                        </Form.Item>
                    </div>
                    <div className={styles.fieldRow}>
                        <Form.Item
                            name="password"
                            label="Mật khẩu"
                            extra="Từ 8 đến 72 ký tự."
                            rules={[
                                { required: true, message: 'Nhập mật khẩu' },
                                { min: 8, max: 72, message: 'Từ 8 đến 72 ký tự' },
                            ]}
                        >
                            <Input.Password autoComplete="new-password" placeholder="Tối thiểu 8 ký tự" />
                        </Form.Item>
                        {/* Bắt gõ lại để tránh gõ nhầm; lấy lại mật khẩu cần liên kết email trước. */}
                        <Form.Item
                            name="confirmPassword"
                            label="Nhập lại mật khẩu"
                            dependencies={['password']}
                            rules={[
                                { required: true, message: 'Nhập lại mật khẩu' },
                                ({ getFieldValue }) => ({
                                    validator: (_, value) => (!value || value === getFieldValue('password')
                                        ? Promise.resolve()
                                        : Promise.reject(new Error('Hai mật khẩu không khớp'))),
                                }),
                            ]}
                        >
                            <Input.Password autoComplete="new-password" placeholder="Nhập lại mật khẩu" />
                        </Form.Item>
                    </div>
                    {generalError && (
                        <Form.Item>
                            <Alert role="alert" type="error" showIcon title={submit.error?.message} />
                        </Form.Item>
                    )}
                    <Button type="primary" size="large" htmlType="submit" block loading={submit.isPending} className={styles.submit}>
                        Đăng ký
                    </Button>
                </Form>
                <p className={styles.switch}>
                    Đã có tài khoản? <Link to={withNext('/login', next)} className={styles.switchLink}>Đăng nhập</Link>
                </p>
            </main>
        </div>
    );
}
