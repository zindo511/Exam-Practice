import { useState } from 'react';
import { Alert, App, Button, Form, Input, Modal } from 'antd';
import { useMutation } from '@tanstack/react-query';
import { ApiError } from '../../shared/http';
import { useCountdown } from '../../shared/useCountdown';
import { confirmLinkEmail, requestLinkEmailCode } from './api';
import { useAuth } from './AuthContext';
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
            okText={step === 'request' ? 'Gửi mã xác thực' : 'Xác nhận'}
            cancelText="Hủy"
            confirmLoading={step === 'request' ? request.isPending : confirm.isPending}
            okButtonProps={{ disabled: step === 'confirm' && attemptsExceeded }}
            onOk={() => (step === 'request' ? requestForm.submit() : confirmForm.submit())}
            onCancel={onClose}
        >
            {step === 'request' ? (
                <Form
                    key="request"
                    form={requestForm}
                    layout="vertical"
                    requiredMark={false}
                    onFinish={(fields) => request.mutate(fields)}
                >
                    <Alert
                        type="info"
                        showIcon
                        style={{ marginBottom: 16 }}
                        title={linked === null
                            ? 'Liên kết email để tự lấy lại mật khẩu khi quên.'
                            : `Email hiện tại: ${linked}. Email mới sẽ thay thế email này.`}
                    />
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
                        extra="Để xác nhận chính bạn đang thao tác."
                        rules={[{ required: true, message: 'Nhập mật khẩu hiện tại' }]}
                    >
                        <Input.Password autoComplete="current-password" />
                    </Form.Item>
                    {requestError !== null && <Alert role="alert" type="error" showIcon title={requestError} />}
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
                    <p>
                        Đã gửi mã 6 số tới <b>{maskEmail(pending?.email ?? '')}</b>. Mã có hiệu lực trong 10 phút.
                        Không thấy thư thì kiểm tra cả mục Spam.
                    </p>
                    <Form.Item
                        label="Mã xác thực"
                        name="code"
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
                    {confirmError !== null && (
                        <Alert role="alert" type="error" showIcon title={confirmError} style={{ marginBottom: 12 }} />
                    )}
                    <Button
                        type="link"
                        style={{ paddingInline: 0 }}
                        disabled={countdown.remaining > 0 || request.isPending}
                        loading={request.isPending}
                        onClick={() => {
                            confirm.reset();
                            if (pending !== null) {
                                request.mutate(pending);
                            }
                        }}
                    >
                        {countdown.remaining > 0 ? `Gửi lại mã sau ${countdown.remaining} giây` : 'Gửi lại mã'}
                    </Button>
                    {request.error !== null && <Alert type="error" showIcon title={request.error.message} />}
                    <Button type="link" style={{ paddingInline: 0, display: 'block' }} onClick={backToRequest}>
                        Đổi email khác
                    </Button>
                    <button type="submit" hidden />
                </Form>
            )}
        </Modal>
    );
}
