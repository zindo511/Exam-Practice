import { useState } from 'react';
import { Alert, App, Form, Input, Modal } from 'antd';
import { useMutation } from '@tanstack/react-query';
import { ApiError } from '../../shared/http';
import { useCountdown } from '../../shared/useCountdown';
import { confirmLinkEmail, requestLinkEmailCode } from './api';
import { useAuth } from './AuthContext';
import styles from './EmailFlow.module.css';
import { maskEmail } from './maskEmail';

const RESEND_SECONDS = 60;

type RequestFields = { email: string; currentPassword: string };
type ConfirmFields = { code: string };

/**
 * Hộp liên kết hoặc đổi email, mở từ thẻ tài khoản ở mọi khung trang. Hai bước: nhập email + mật khẩu hiện tại để
 * nhận mã OTP, rồi nhập mã 6 số. Chỉ đổi sang email khác, không có xóa email (email dùng để lấy lại mật khẩu).
 */
export function LinkEmailDialog({ onClose }: { onClose: () => void }) {
    const { message } = App.useApp();
    const { user, updateUser } = useAuth();
    const [requestForm] = Form.useForm<RequestFields>();
    const [confirmForm] = Form.useForm<ConfirmFields>();
    // Giữ lại email và mật khẩu vừa nhập (chỉ trong bộ nhớ của hộp thoại) để bấm "Gửi lại mã".
    const [pending, setPending] = useState<RequestFields | null>(null);
    const countdown = useCountdown(RESEND_SECONDS);
    const linked = user?.email ?? null;

    const request = useMutation({
        mutationFn: (fields: RequestFields) => requestLinkEmailCode(fields.email.trim(), fields.currentPassword),
        onSuccess: (_, fields) => {
            setPending({ email: fields.email.trim(), currentPassword: fields.currentPassword });
            confirmForm.resetFields();
            countdown.start();
        },
        onError: (error) => {
            if (!(error instanceof ApiError)) {
                return;
            }
            if (error.code === 'WRONG_PASSWORD') {
                requestForm.setFields([{ name: 'currentPassword', errors: [error.message] }]);
            } else if (error.code === 'EMAIL_TAKEN' || error.code === 'EMAIL_ALREADY_LINKED') {
                requestForm.setFields([{ name: 'email', errors: [error.message] }]);
            }
            for (const { field, message: text } of error.errors) {
                if (field === 'email' || field === 'currentPassword') {
                    requestForm.setFields([{ name: field, errors: [text] }]);
                }
            }
        },
    });

    const confirm = useMutation({
        mutationFn: ({ code }: ConfirmFields) => confirmLinkEmail(pending?.email ?? '', code),
        onSuccess: (updated) => {
            updateUser(updated);
            message.success(linked === null ? 'Đã liên kết email.' : 'Đã đổi email.');
            onClose();
        },
        onError: (error) => {
            if (error instanceof ApiError && (error.code === 'OTP_INVALID' || error.code === 'VALIDATION_FAILED')) {
                confirmForm.setFields([{ name: 'code', errors: [error.message] }]);
            }
        },
    });

    /** Lỗi không gắn được vào ô nào thì hiện ở khung chung. */
    function generalError(error: Error | null, fieldCodes: string[]): string | null {
        if (error === null) {
            return null;
        }
        if (error instanceof ApiError && (fieldCodes.includes(error.code) || error.code === 'VALIDATION_FAILED')) {
            return null;
        }
        return error.message;
    }

    const step = pending === null ? 'request' : 'confirm';
    const attemptsExceeded = confirm.error instanceof ApiError && confirm.error.code === 'OTP_ATTEMPTS_EXCEEDED';

    const requestError = generalError(request.error, ['WRONG_PASSWORD', 'EMAIL_TAKEN', 'EMAIL_ALREADY_LINKED']);
    const confirmError = generalError(confirm.error, ['OTP_INVALID']);

    function backToRequest() {
        setPending(null);
        confirm.reset();
        request.reset();
    }

    return (
        <Modal
            open
            title={linked === null ? 'Liên kết email' : 'Đổi email'}
            okText={step === 'request' ? 'Gửi mã xác thực' : (linked === null ? 'Liên kết email' : 'Lưu email mới')}
            cancelText="Hủy"
            confirmLoading={step === 'request' ? request.isPending : confirm.isPending}
            okButtonProps={{ disabled: step === 'confirm' && attemptsExceeded }}
            onOk={() => (step === 'request' ? requestForm.submit() : confirmForm.submit())}
            onCancel={onClose}
        >
            <div className={styles.progress} aria-label={step === 'request' ? 'Bước 1 trên 2' : 'Bước 2 trên 2'}>
                <div className={styles.progressHeader}>
                    <span className={styles.progressLabel}>
                        {step === 'request' ? 'Bước 1 / 2' : 'Bước 2 / 2'}
                    </span>
                    <span className={styles.progressLabel}>
                        {step === 'request' ? 'Thông tin email' : 'Xác thực mã'}
                    </span>
                </div>
                <div className={styles.progressTrack} aria-hidden="true">
                    <span className={styles.progressSegmentActive} />
                    <span className={step === 'confirm' ? styles.progressSegmentActive : styles.progressSegment} />
                </div>
            </div>

            {step === 'request' ? (
                <Form
                    key="request"
                    form={requestForm}
                    layout="vertical"
                    requiredMark={false}
                    onFinish={(fields) => request.mutate(fields)}
                >
                    {linked === null ? (
                        <p className={styles.lead}>
                            Liên kết email để tự lấy lại mật khẩu khi quên. Hệ thống sẽ gửi mã 6 số để xác nhận bạn sở hữu hộp thư này.
                        </p>
                    ) : (
                        <div className={styles.emailStrip}>
                            <div className={styles.emailStripInfo}>
                                <span className={styles.emailStripLabel}>Email đang liên kết</span>
                                <span className={styles.emailStripValue}>{linked}</span>
                            </div>
                        </div>
                    )}
                    <Form.Item
                        label={linked === null ? 'Email' : 'Email mới'}
                        name="email"
                        rules={[
                            { required: true, whitespace: true, message: 'Nhập email' },
                            { type: 'email', message: 'Email không đúng định dạng' },
                            { max: 255, message: 'Tối đa 255 ký tự' },
                        ]}
                    >
                        <Input type="email" autoComplete="email" placeholder="ten@example.com" autoFocus />
                    </Form.Item>
                    <Form.Item
                        label="Mật khẩu hiện tại"
                        name="currentPassword"
                        extra="Nhập mật khẩu để xác nhận chính bạn đang thao tác."
                        rules={[{ required: true, message: 'Nhập mật khẩu hiện tại' }]}
                    >
                        <Input.Password autoComplete="current-password" />
                    </Form.Item>
                    {requestError !== null && (
                        <Alert role="alert" type="error" showIcon title={requestError} className={styles.alertBlock} />
                    )}
                    <button type="submit" hidden />
                </Form>
            ) : (
                <Form
                    key="confirm"
                    form={confirmForm}
                    layout="vertical"
                    requiredMark={false}
                    onFinish={(fields) => confirm.mutate(fields)}
                >
                    <div className={styles.emailStrip}>
                        <div className={styles.emailStripInfo}>
                            <span className={styles.emailStripLabel}>Đã gửi mã 6 số tới</span>
                            <span className={styles.emailStripValue}>{maskEmail(pending?.email ?? '')}</span>
                        </div>
                        <button type="button" className={styles.emailStripAction} onClick={backToRequest}>
                            Đổi email
                        </button>
                    </div>
                    <Form.Item
                        label="Mã xác thực"
                        name="code"
                        className={styles.otpField}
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
                            onInput={(cells) => confirmForm.setFieldValue('code', cells.join(''))}
                        />
                    </Form.Item>
                    <p className={styles.otpHint}>
                        Mã có hiệu lực trong 10 phút. Không thấy thư thì kiểm tra thêm mục Spam.
                    </p>
                    {confirmError !== null && (
                        <Alert role="alert" type="error" showIcon title={confirmError} className={styles.alertBlock} />
                    )}
                    {request.error !== null && (
                        <Alert role="alert" type="error" showIcon title={request.error.message} className={styles.alertBlock} />
                    )}
                    <div className={styles.resendRow}>
                        <span>Chưa nhận được mã?</span>
                        <button
                            type="button"
                            className={styles.resendButton}
                            disabled={countdown.remaining > 0 || request.isPending}
                            onClick={() => {
                                confirm.reset();
                                if (pending !== null) {
                                    request.mutate(pending);
                                }
                            }}
                        >
                            {request.isPending
                                ? 'Đang gửi...'
                                : countdown.remaining > 0
                                    ? `Gửi lại sau ${countdown.remaining} giây`
                                    : 'Gửi lại mã'}
                        </button>
                    </div>
                    <button type="submit" hidden />
                </Form>
            )}
        </Modal>
    );
}
