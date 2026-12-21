import { Alert, Form, Input, Modal } from 'antd';
import { useMutation } from '@tanstack/react-query';

type Props = {
    title: string;
    okText: string;
    label: string;
    placeholder: string;
    /** Tên đang có khi đổi tên; rỗng khi tạo mới. */
    initialName?: string;
    /** Ghi chú dưới ô, ví dụ "Thuộc môn: Toán 7". */
    extra?: string;
    save: (name: string) => Promise<unknown>;
    onClose: () => void;
    /** Nhận kết quả của `save`, ví dụ môn vừa tạo. */
    onDone: (result: unknown) => void;
};

type Values = { name: string };

/** Hộp thoại nhập một tên: tạo hoặc đổi tên môn, chuyên đề (ADR-0035). Lỗi trùng tên của backend hiện ngay trong hộp. */
export function NameDialog({ title, okText, label, placeholder, initialName = '', extra, save, onClose, onDone }: Props) {
    const [form] = Form.useForm<Values>();
    const mutation = useMutation({ mutationFn: (name: string) => save(name), onSuccess: onDone });

    return (
        <Modal
            open
            title={title}
            okText={okText}
            cancelText="Hủy"
            confirmLoading={mutation.isPending}
            onOk={() => form.submit()}
            onCancel={onClose}
            mask={{ closable: false }}
        >
            <Form<Values>
                form={form}
                layout="vertical"
                requiredMark={false}
                initialValues={{ name: initialName }}
                onFinish={({ name }) => {
                    if (!mutation.isPending) {
                        mutation.mutate(name.trim());
                    }
                }}
            >
                <Form.Item
                    name="name"
                    label={label}
                    extra={extra}
                    rules={[
                        { required: true, whitespace: true, message: `Nhập ${label.toLowerCase()}` },
                        { max: 100, message: 'Tối đa 100 ký tự' },
                    ]}
                >
                    {/* Form chỉ có một ô nên Enter đã tự gửi form. */}
                    <Input autoFocus placeholder={placeholder} />
                </Form.Item>
                {mutation.error !== null && <Alert type="error" showIcon title={mutation.error.message} />}
            </Form>
        </Modal>
    );
}
