import { Alert, Button, Form, Input, Typography } from 'antd';
import { useMutation } from '@tanstack/react-query';
import { Link, Navigate, useSearchParams } from 'react-router';
import { BrandLogo } from '../../shared/BrandLogo';
import { FullPageSpin } from '../../shared/CenteredPage';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { useAuth } from './AuthContext';
import styles from './AuthPage.module.css';
import { AuthShowcase } from './AuthShowcase';
import { safeNext, withNext } from './nextPath';
import { HOME } from './RequireRole';

type LoginForm = { username: string; password: string };

export function LoginPage() {
    useDocumentTitle('Đăng nhập');
    const { user, hasToken, error, login } = useAuth();
    // Mở từ link tham gia kỳ thi thì đăng nhập xong quay lại link đó.
    const [searchParams] = useSearchParams();
    const next = safeNext(searchParams.get('next'));
    const submit = useMutation({
        mutationFn: ({ username, password }: LoginForm) => login(username, password),
    });

    if (user !== null) {
        return <Navigate to={next ?? HOME[user.role]} replace />;
    }
    // Chờ tải thông tin người dùng khi còn token; nếu lỗi (/me 5xx/mạng) thì giữ ở màn đăng nhập để tránh vòng lặp redirect.
    if (hasToken && error === null) {
        return <FullPageSpin />;
    }

    return (
        <div className={styles.shell}>
            <AuthShowcase />
            <div className={styles.formPane}>
                <div className={styles.mobileBrand}>
                    <BrandLogo size="md" />
                </div>
                <main className={styles.card}>
                    <div className={styles.cardHead}>
                        <Typography.Title level={1} className={styles.title}>Đăng nhập</Typography.Title>
                        <p className={styles.subtitle}>Nhập tài khoản để vào lớp học hoặc soạn đề.</p>
                    </div>
                    <Form<LoginForm> layout="vertical" size="large" requiredMark={false} onFinish={(form) => submit.mutate(form)}>
                        {hasToken && error !== null && submit.error === null && (
                            <Form.Item>
                                <Alert
                                    role="alert"
                                    type="warning"
                                    showIcon
                                    title="Không thể xác thực phiên đăng nhập trước đó"
                                    description={error.message}
                                />
                            </Form.Item>
                        )}
                        <Form.Item
                            name="username"
                            label="Tên đăng nhập"
                            rules={[{ required: true, whitespace: true, message: 'Nhập tên đăng nhập' }]}
                        >
                            <Input autoComplete="username" placeholder="Nhập tên đăng nhập" autoFocus />
                        </Form.Item>
                        <Form.Item name="password" label="Mật khẩu" rules={[{ required: true, message: 'Nhập mật khẩu' }]}>
                            <Input.Password autoComplete="current-password" placeholder="Nhập mật khẩu" />
                        </Form.Item>
                        {submit.error !== null && (
                            <Form.Item>
                                <Alert role="alert" type="error" showIcon title={submit.error.message} />
                            </Form.Item>
                        )}
                        <Button type="primary" size="large" htmlType="submit" block loading={submit.isPending} className={styles.submit}>
                            Đăng nhập
                        </Button>
                    </Form>
                    <p className={styles.switch}>
                        Chưa có tài khoản? <Link to={withNext('/register', next)} className={styles.switchLink}>Đăng ký ngay</Link>
                    </p>
                </main>
            </div>
        </div>
    );
}
