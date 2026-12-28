import { useState } from 'react';
import { Alert, Button, Form, Input, Typography } from 'antd';
import { CheckCircleOutlined } from '@ant-design/icons';
import { useMutation } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router';
import { BrandLogo } from '../../shared/BrandLogo';
import { FullPageSpin } from '../../shared/CenteredPage';
import { ApiError } from '../../shared/http';
import { StatusView } from '../../shared/StatusView';
import { useCountdown } from '../../shared/useCountdown';
import { SeasonScene } from '../../shared/appearance/SeasonScene';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { forgotPassword, resetPassword, verifyResetOtp } from './api';
import { useAuth } from './AuthContext';
import styles from './AuthPage.module.css';
import flowStyles from './EmailFlow.module.css';
import { maskEmail } from './maskEmail';
import { HOME } from './RequireRole';

const RESEND_SECONDS = 60;

type EmailFields = { email: string };
type CodeFields = { code: string };
type PasswordFields = { newPassword: string; confirmPassword: string };

type Stage =
    | { step: 'email' }
    | { step: 'code'; email: string }
    | { step: 'password'; email: string; resetToken: string }
    | { step: 'done' };

const STEP_META: Record<Exclude<Stage['step'], 'done'>, { index: number; label: string; title: string; subtitle: string }> = {
    email: {
        index: 1,
        label: 'Nhập email',
        title: 'Quên mật khẩu',
        subtitle: 'Nhập email đã liên kết với tài khoản để nhận mã xác thực 6 số.',
    },
    code: {
        index: 2,
        label: 'Xác thực mã',
        title: 'Nhập mã xác thực',
        subtitle: 'Nếu email này đã liên kết với một tài khoản, mã 6 số đã được gửi tới hộp thư đó.',
    },
    password: {
        index: 3,
        label: 'Mật khẩu mới',
        title: 'Đặt mật khẩu mới',
        subtitle: 'Tạo mật khẩu mới cho tài khoản của bạn. Hoàn tất trong vòng 5 phút.',
    },
};

/**
 * Quên mật khẩu 3 bước, không cần đăng nhập: nhập email đã liên kết → nhập mã OTP 6 số → đặt mật khẩu mới.
 * Mã đúng thì máy chủ trả token sống 5 phút chỉ dùng để đổi mật khẩu; đổi xong mọi phiên cũ bị đăng xuất.
 */
export function ForgotPasswordPage() {
    useDocumentTitle('Quên mật khẩu');
    const { user, hasToken, error } = useAuth();
    const [stage, setStage] = useState<Stage>({ step: 'email' });
    const [emailForm] = Form.useForm<EmailFields>();
    const [codeForm] = Form.useForm<CodeFields>();
    const [passwordForm] = Form.useForm<PasswordFields>();
    const countdown = useCountdown(RESEND_SECONDS);

    const sendCode = useMutation({
        mutationFn: (email: string) => forgotPassword(email),
        onSuccess: (_, email) => {
            setStage({ step: 'code', email });
            codeForm.resetFields();
            countdown.start();
        },
        onError: (e) => {
            if (e instanceof ApiError) {
                const field = e.errors.find(({ field: name }) => name === 'email');
                if (field !== undefined) {
                    emailForm.setFields([{ name: 'email', errors: [field.message] }]);
                }
            }
        },
    });

    const verify = useMutation({
        mutationFn: ({ email, code }: { email: string; code: string }) => verifyResetOtp(email, code),
        onSuccess: ({ resetToken }, { email }) => {
            setStage({ step: 'password', email, resetToken });
            passwordForm.resetFields();
        },
        onError: (e) => {
            if (e instanceof ApiError && e.code === 'OTP_INVALID') {
                codeForm.setFields([{ name: 'code', errors: [e.message] }]);
            }
        },
    });

    const reset = useMutation({
        mutationFn: ({ resetToken, newPassword }: { resetToken: string; newPassword: string }) =>
            resetPassword(resetToken, newPassword),
        onSuccess: () => setStage({ step: 'done' }),
        onError: (e) => {
            if (e instanceof ApiError) {
                const field = e.errors.find(({ field: name }) => name === 'newPassword');
                if (field !== undefined) {
                    passwordForm.setFields([{ name: 'newPassword', errors: [field.message] }]);
                }
            }
        },
    });

    function restart() {
        sendCode.reset();
        verify.reset();
        reset.reset();
        setStage({ step: 'email' });
    }

    if (user !== null) {
        return <Navigate to={HOME[user.role]} replace />;
    }
    if (hasToken && error === null) {
        return <FullPageSpin />;
    }
    if (stage.step === 'done') {
        return (
            <StatusView
                icon={<CheckCircleOutlined />}
                title="Đã đặt lại mật khẩu"
                subTitle="Mọi thiết bị đang đăng nhập đã bị đăng xuất. Hãy đăng nhập lại bằng mật khẩu mới."
                actionLabel="Về màn đăng nhập"
                to="/login"
            />
        );
    }

    const meta = STEP_META[stage.step];
    const verifyError = verify.error instanceof ApiError && verify.error.code === 'OTP_INVALID'
        ? null
        : verify.error?.message ?? null;
    const attemptsExceeded = verify.error instanceof ApiError && verify.error.code === 'OTP_ATTEMPTS_EXCEEDED';
    const tokenExpired = reset.error instanceof ApiError && reset.error.code === 'RESET_TOKEN_INVALID';
    const sendError = sendCode.error instanceof ApiError && sendCode.error.code === 'VALIDATION_FAILED'
        ? null
        : sendCode.error?.message ?? null;

    return (
        <div className={styles.shell}>
            <SeasonScene />
            <div className={styles.brand}>
                <BrandLogo size="md" />
            </div>
            <main className={styles.card}>
                <div className={flowStyles.progress} aria-label={`Bước ${meta.index} trên 3`}>
                    <div className={flowStyles.progressHeader}>
                        <span className={flowStyles.progressLabel}>Bước {meta.index} / 3</span>
                        <span className={flowStyles.progressLabel}>{meta.label}</span>
                    </div>
                    <div className={flowStyles.progressTrack} aria-hidden="true">
                        <span className={flowStyles.progressSegmentActive} />
                        <span className={meta.index >= 2 ? flowStyles.progressSegmentActive : flowStyles.progressSegment} />
                        <span className={meta.index >= 3 ? flowStyles.progressSegmentActive : flowStyles.progressSegment} />
                    </div>
                </div>

                <div className={styles.cardHead}>
                    <Typography.Title level={1} className={styles.title}>{meta.title}</Typography.Title>
                    <p className={styles.subtitle}>{meta.subtitle}</p>
                </div>

                {stage.step === 'email' && (
                    <Form<EmailFields>
                        key="email"
                        form={emailForm}
                        layout="vertical"
                        size="large"
                        requiredMark={false}
                        onFinish={({ email }) => sendCode.mutate(email.trim())}
                    >
                        <Form.Item
                            name="email"
                            label="Email đã liên kết"
                            extra="Tài khoản chưa liên kết email thì nhờ quản trị viên đặt lại mật khẩu."
                            rules={[
                                { required: true, whitespace: true, message: 'Nhập email' },
                                { type: 'email', message: 'Email không đúng định dạng' },
                            ]}
                        >
                            <Input type="email" autoComplete="email" placeholder="ten@example.com" autoFocus />
                        </Form.Item>
                        {sendError !== null && (
                            <Form.Item>
                                <Alert role="alert" type="error" showIcon title={sendError} />
                            </Form.Item>
                        )}
                        <Button type="primary" size="large" htmlType="submit" block loading={sendCode.isPending} className={styles.submit}>
                            Gửi mã xác thực
                        </Button>
                    </Form>
                )}

                {stage.step === 'code' && (
                    <Form<CodeFields>
                        key="code"
                        form={codeForm}
                        layout="vertical"
                        size="large"
                        requiredMark={false}
                        onFinish={({ code }) => verify.mutate({ email: stage.email, code })}
                    >
                        <div className={flowStyles.emailStrip}>
                            <div className={flowStyles.emailStripInfo}>
                                <span className={flowStyles.emailStripLabel}>Hộp thư nhận mã</span>
                                <span className={flowStyles.emailStripValue}>{maskEmail(stage.email)}</span>
                            </div>
                            <button type="button" className={flowStyles.emailStripAction} onClick={restart}>
                                Đổi email
                            </button>
                        </div>

                        <Form.Item
                            name="code"
                            label="Mã xác thực"
                            className={flowStyles.otpField}
                            extra="Mã có hiệu lực trong 10 phút. Không thấy thư thì kiểm tra mục Spam."
                            rules={[
                                { required: true, message: 'Nhập mã xác thực' },
                                { pattern: /^\d{6}$/, message: 'Mã gồm 6 chữ số' },
                            ]}
                        >
                            <Input.OTP
                                length={6}
                                inputMode="numeric"
                                autoFocus
                                disabled={attemptsExceeded}
                                onInput={(cells) => codeForm.setFieldValue('code', cells.join(''))}
                            />
                        </Form.Item>

                        {verifyError !== null && (
                            <Form.Item>
                                <Alert role="alert" type="error" showIcon title={verifyError} />
                            </Form.Item>
                        )}
                        {sendCode.error !== null && (
                            <Form.Item>
                                <Alert role="alert" type="error" showIcon title={sendCode.error.message} />
                            </Form.Item>
                        )}
                        <Button
                            type="primary"
                            size="large"
                            htmlType="submit"
                            block
                            disabled={attemptsExceeded}
                            loading={verify.isPending}
                            className={styles.submit}
                        >
                            Xác nhận mã
                        </Button>
                        <div className={flowStyles.resendRow}>
                            <span>Chưa nhận được mã?</span>
                            <button
                                type="button"
                                className={flowStyles.resendButton}
                                disabled={countdown.remaining > 0 || sendCode.isPending}
                                onClick={() => {
                                    verify.reset();
                                    sendCode.mutate(stage.email);
                                }}
                            >
                                {sendCode.isPending
                                    ? 'Đang gửi...'
                                    : countdown.remaining > 0
                                        ? `Gửi lại sau ${countdown.remaining} giây`
                                        : 'Gửi lại mã'}
                            </button>
                        </div>
                    </Form>
                )}

                {stage.step === 'password' && (
                    <Form<PasswordFields>
                        key="password"
                        form={passwordForm}
                        layout="vertical"
                        size="large"
                        requiredMark={false}
                        onFinish={({ newPassword }) => reset.mutate({ resetToken: stage.resetToken, newPassword })}
                    >
                        <div className={flowStyles.emailStrip}>
                            <div className={flowStyles.emailStripInfo}>
                                <span className={flowStyles.emailStripLabel}>Đã xác thực hộp thư</span>
                                <span className={flowStyles.emailStripValue}>{maskEmail(stage.email)}</span>
                            </div>
                        </div>

                        <Form.Item
                            name="newPassword"
                            label="Mật khẩu mới"
                            extra="Từ 8 đến 72 ký tự. Mọi thiết bị đang đăng nhập sẽ bị đăng xuất."
                            rules={[
                                { required: true, message: 'Nhập mật khẩu mới' },
                                { min: 8, max: 72, message: 'Từ 8 đến 72 ký tự' },
                            ]}
                        >
                            <Input.Password autoComplete="new-password" placeholder="Tối thiểu 8 ký tự" autoFocus />
                        </Form.Item>
                        <Form.Item
                            name="confirmPassword"
                            label="Nhập lại mật khẩu mới"
                            dependencies={['newPassword']}
                            rules={[
                                { required: true, message: 'Nhập lại mật khẩu mới' },
                                ({ getFieldValue }) => ({
                                    validator: (_, value) => (!value || value === getFieldValue('newPassword')
                                        ? Promise.resolve()
                                        : Promise.reject(new Error('Hai mật khẩu không khớp'))),
                                }),
                            ]}
                        >
                            <Input.Password autoComplete="new-password" placeholder="Nhập lại mật khẩu mới" />
                        </Form.Item>
                        {reset.error !== null && !(reset.error instanceof ApiError && reset.error.code === 'VALIDATION_FAILED') && (
                            <Form.Item>
                                <Alert
                                    role="alert"
                                    type="error"
                                    showIcon
                                    title={reset.error.message}
                                    action={tokenExpired ? <Button size="small" onClick={restart}>Làm lại</Button> : undefined}
                                />
                            </Form.Item>
                        )}
                        <Button
                            type="primary"
                            size="large"
                            htmlType="submit"
                            block
                            disabled={tokenExpired}
                            loading={reset.isPending}
                            className={styles.submit}
                        >
                            Đặt lại mật khẩu
                        </Button>
                    </Form>
                )}

                <p className={styles.switch}>
                    Nhớ mật khẩu rồi? <Link to="/login" className={styles.switchLink}>Đăng nhập</Link>
                </p>
            </main>
        </div>
    );
}
