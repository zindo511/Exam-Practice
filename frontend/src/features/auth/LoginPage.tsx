import { Alert, Button, Form, Input, Typography } from 'antd';
import { useMutation } from '@tanstack/react-query';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { useAuth } from './AuthContext';
import styles from './AuthPage.module.css';
import { safeNext, withNext } from './nextPath';
import { HOME } from './RequireRole';

type LoginForm = { username: string; password: string };

export function LoginPage() {
    useDocumentTitle('Đăng nhập');
    const { user, hasToken, login } = useAuth();
    // Mở từ link tham gia kỳ thi thì đăng nhập xong quay lại link đó.
    const [searchParams] = useSearchParams();
    const next = safeNext(searchParams.get('next'));
    const submit = useMutation({
        mutationFn: ({ username, password }: LoginForm) => login(username, password),
    });

    if (user !== null) {
        return <Navigate to={next ?? HOME[user.role]} replace />;
    }
    // Mở lại trang khi còn token: để RequireRole tải người dùng hoặc báo lỗi.
    if (hasToken) {
        return <Navigate to={next ?? HOME.STUDENT} replace />;
    }

    return (
        <div className={styles.page}>
            <div className={styles.brandGroup}>
                <div className={styles.brand}>
                    <span aria-hidden="true" className={styles.brandMark}>EP</span>
                    Exam Practice
                </div>
                <p className={styles.tagline}>Hệ thống thi trực tuyến cho giáo viên và học sinh</p>
            </div>
            <main className={styles.card}>
                <div className={styles.cardHead}>
                    <Typography.Title level={1} className={styles.title}>Đăng nhập</Typography.Title>
                    <p className={styles.subtitle}>Nhập tài khoản để vào lớp học hoặc soạn đề.</p>
                </div>
                <Form<LoginForm> layout="vertical" size="large" requiredMark={false} onFinish={(form) => submit.mutate(form)}>
                    <Form.Item
                        name="username"
                        label="Tên đăng nhập"
                        rules={[{ required: true, whitespace: true, message: 'Nhập tên đăng nhập' }]}
                    >
                        <Input autoComplete="username" autoFocus />
                    </Form.Item>
                    <Form.Item name="password" label="Mật khẩu" rules={[{ required: true, message: 'Nhập mật khẩu' }]}>
                        <Input.Password autoComplete="current-password" />
                    </Form.Item>
                    {submit.error !== null && (
                        <Form.Item>
                            <Alert type="error" showIcon title={submit.error.message} />
                        </Form.Item>
                    )}
                    <Button type="primary" htmlType="submit" block loading={submit.isPending} className={styles.submit}>
                        Đăng nhập
                    </Button>
                </Form>
                <p className={styles.switch}>Chưa có tài khoản? <Link to={withNext('/register', next)}>Đăng ký</Link></p>
            </main>
        </div>
    );
}
