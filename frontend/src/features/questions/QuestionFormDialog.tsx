import { useRef, useState, type ChangeEvent, type ClipboardEvent } from 'react';
import { Alert, Button, Form, Input, Modal, Radio, Typography } from 'antd';
import { useMutation } from '@tanstack/react-query';
import { MathText } from '../../shared/math/MathText';
import { QuestionImage } from '../../shared/QuestionImage';
import {
    createQuestion,
    IMAGE_ACCEPT,
    MAX_ACCEPTED_ANSWERS,
    MAX_ANSWER_LENGTH,
    MAX_IMAGE_BYTES,
    updateQuestion,
    uploadImage,
    type Question,
    type QuestionInput,
    type QuestionType,
    type UploadedImage,
} from './api';
import styles from './QuestionFormDialog.module.css';
import { QuestionOptions } from './QuestionOptions';

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;
const LETTERS = 'ABCDEF';

/** Đổi loại câu không xóa phần của loại kia, để đổi qua đổi lại không mất chữ đã gõ. */
type Fields = {
    type: QuestionType;
    content: string;
    options: string[];
    correctOption?: number;
    acceptedAnswers: string[];
};

type Props = {
    /** `null` là thêm câu mới. */
    question: Question | null;
    onClose: () => void;
    /** Nhận câu vừa lưu, để màn soạn đề thêm ngay câu mới vào đề. */
    onSaved: (question: Question) => void;
};

/** Hộp thoại thêm và sửa câu hỏi. Mở mới mỗi lần, nên form luôn bắt đầu từ dữ liệu của câu đang chọn. */
export function QuestionFormDialog({ question, onClose, onSaved }: Props) {
    const [form] = Form.useForm<Fields>();
    const optionsRef = useRef<HTMLDivElement>(null);
    const fileRef = useRef<HTMLInputElement>(null);

    // Ảnh của câu: tải lên ngay khi chọn file, lưu câu thì gửi kèm key (ADR-0023).
    const [image, setImage] = useState<UploadedImage | null>(
        question?.imageKey != null && question.imageUrl !== null ? { key: question.imageKey, url: question.imageUrl } : null,
    );
    const [imageError, setImageError] = useState<string | null>(null);
    const upload = useMutation({
        mutationFn: uploadImage,
        onSuccess: (uploaded) => setImage(uploaded),
        onError: (error) => setImageError(error.message),
    });

    /** Kiểm tra dung lượng trước để khỏi gửi file lớn; loại ảnh thì backend xét theo nội dung file. */
    function uploadFile(file: File): void {
        setImageError(null);
        if (file.size > MAX_IMAGE_BYTES) {
            setImageError('Ảnh tối đa 2 MB. Hãy giảm kích thước ảnh rồi thử lại.');
            return;
        }
        upload.mutate(file);
    }

    function onPickImage(event: ChangeEvent<HTMLInputElement>): void {
        const file = event.target.files?.[0];
        // Xóa giá trị để chọn lại đúng file vừa chọn vẫn chạy onChange.
        event.target.value = '';
        if (file !== undefined) {
            uploadFile(file);
        }
    }

    /**
     * Dán ảnh (Ctrl+V) ở bất cứ đâu trong form, ví dụ ảnh chụp màn hình hay hình copy từ Overleaf. Clipboard có
     * chữ thì để trình duyệt dán chữ như thường: copy từ Word thường kèm cả ảnh của đoạn chữ, không nên lấy ảnh đó.
     */
    function onPaste(event: ClipboardEvent<HTMLDivElement>): void {
        const data = event.clipboardData;
        if (data.getData('text/plain') !== '' || upload.isPending) {
            return;
        }
        const file = Array.from(data.files).find((f) => f.type.startsWith('image/'));
        if (file !== undefined) {
            event.preventDefault();
            uploadFile(file);
        }
    }

    // Xem trước khi có công thức, để giáo viên thấy ngay mình gõ LaTeX đúng hay sai.
    const type = Form.useWatch('type', form) ?? question?.type ?? 'SINGLE_CHOICE';
    const shortAnswer = type === 'SHORT_ANSWER';
    const content = Form.useWatch('content', form) ?? '';
    const options = (Form.useWatch('options', form) ?? []).map((option) => option ?? '');
    const correctOption = Form.useWatch('correctOption', form) ?? -1;
    const acceptedAnswers = (Form.useWatch('acceptedAnswers', form) ?? []).map((answer) => answer ?? '');
    const hasMath = [content, ...(shortAnswer ? acceptedAnswers : options)].some((text) => text.includes('$'));

    const save = useMutation({
        mutationFn: (input: QuestionInput) =>
            question === null ? createQuestion(input) : updateQuestion(question.id, input),
        onSuccess: onSaved,
    });

    function submit(fields: Fields): void {
        const content = fields.content.trim();
        const imageKey = image?.key ?? null;
        save.mutate(fields.type === 'SHORT_ANSWER'
            ? { type: 'SHORT_ANSWER', content, acceptedAnswers: fields.acceptedAnswers.map((a) => a.trim()), imageKey }
            : {
                type: 'SINGLE_CHOICE',
                content,
                options: fields.options.map((option) => option.trim()),
                correctOption: fields.correctOption ?? 0,
                imageKey,
            });
    }

    /** Bỏ một lựa chọn thì đáp án đúng phía sau dồn lên; bỏ đúng đáp án đúng thì bắt chọn lại. */
    function onRemove(index: number, remove: (index: number) => void): void {
        const correct = form.getFieldValue('correctOption') as number | undefined;
        remove(index);
        if (correct === index) {
            form.setFieldValue('correctOption', undefined);
        } else if (correct !== undefined && correct > index) {
            form.setFieldValue('correctOption', correct - 1);
        }
    }

    /** Thêm một ô lựa chọn rồi đưa con trỏ vào ô đó. */
    function onAdd(add: (value: string) => void): void {
        add('');
        setTimeout(() => {
            const inputs = optionsRef.current?.querySelectorAll<HTMLInputElement>('input[type="text"]');
            inputs?.[inputs.length - 1]?.focus();
        });
    }

    const initialValues: Fields = {
        type: question?.type ?? 'SINGLE_CHOICE',
        content: question?.content ?? '',
        options: question !== null && question.options.length > 0 ? question.options : ['', '', '', ''],
        correctOption: question?.correctOption ?? 0,
        acceptedAnswers: question?.acceptedAnswers ?? [''],
    };

    return (
        <Modal
            open
            title={question === null ? 'Thêm câu hỏi' : 'Sửa câu hỏi'}
            width={640}
            okText="Lưu câu hỏi"
            cancelText="Hủy"
            confirmLoading={save.isPending}
            okButtonProps={{ disabled: upload.isPending }}
            onOk={() => form.submit()}
            onCancel={onClose}
            mask={{ closable: false }}
        >
            <div onPaste={onPaste}>
                <Form<Fields> form={form} layout="vertical" requiredMark={false} initialValues={initialValues} onFinish={submit}>
                    <Form.Item name="type" label="Loại câu">
                        <Radio.Group optionType="button" buttonStyle="solid">
                            <Radio value="SINGLE_CHOICE">Trắc nghiệm</Radio>
                            <Radio value="SHORT_ANSWER">Trả lời ngắn</Radio>
                        </Radio.Group>
                    </Form.Item>

                    <Form.Item
                        name="content"
                        label="Nội dung câu hỏi"
                        extra="Công thức toán gõ bằng LaTeX giữa hai dấu $, ví dụ $x^2 + 1$. Công thức đứng riêng một dòng dùng $$...$$."
                        rules={[
                            { required: true, whitespace: true, message: 'Nhập nội dung câu hỏi' },
                            { max: 2000, message: 'Tối đa 2000 ký tự' },
                        ]}
                    >
                        <Input.TextArea autoSize={{ minRows: 2, maxRows: 8 }} autoFocus />
                    </Form.Item>

                    <div className={styles.imageField}>
                        <div className={styles.imageLabel}>Hình (không bắt buộc)</div>
                        <QuestionImage url={image?.url ?? null} />
                        <div className={styles.imageActions}>
                            <Button loading={upload.isPending} onClick={() => fileRef.current?.click()}>
                                {image === null ? 'Thêm hình' : 'Đổi hình'}
                            </Button>
                            {image !== null && (
                                <Button type="text" danger disabled={upload.isPending} onClick={() => setImage(null)}>
                                    Bỏ hình
                                </Button>
                            )}
                        </div>
                        <Typography.Text type="secondary">
                            Chọn file hoặc dán ảnh (Ctrl+V). PNG, JPEG, WebP hoặc SVG, tối đa 2 MB. Hình TikZ: biên dịch ra SVG
                            (ví dụ trên Overleaf) rồi tải lên.
                        </Typography.Text>
                        <input
                            ref={fileRef}
                            type="file"
                            accept={IMAGE_ACCEPT}
                            className={styles.fileInput}
                            aria-label="Chọn file hình"
                            onChange={onPickImage}
                        />
                        {imageError !== null && <Alert type="error" showIcon title={imageError} />}
                    </div>

                    {shortAnswer ? (
                        <Form.Item
                            label="Đáp án chấp nhận được"
                            extra={'Học sinh gõ khớp một đáp án là đúng. Không phân biệt hoa thường, khoảng trắng thừa, '
                                + 'dấu câu ở cuối; số viết 0,5 hay 0.5 như nhau. Vẫn phân biệt dấu tiếng Việt: muốn nhận '
                                + 'cả "Ha Noi" thì thêm đáp án đó. Đáp án số không dùng dấu phân cách hàng nghìn.'}
                        >
                            <Form.List
                                name="acceptedAnswers"
                                rules={[{
                                    validator: async (_, value: string[] | undefined) => {
                                        if (value === undefined || value.length === 0) {
                                            throw new Error('Cần ít nhất 1 đáp án');
                                        }
                                    },
                                }]}
                            >
                                {(fields, { add, remove }, { errors }) => (
                                    <div className={styles.options}>
                                        {fields.map((field, index) => (
                                            <div key={field.key} className={styles.row}>
                                                <Form.Item
                                                    name={field.name}
                                                    className={styles.input}
                                                    rules={[
                                                        { required: true, whitespace: true, message: 'Nhập đáp án hoặc bỏ đi' },
                                                        { max: MAX_ANSWER_LENGTH, message: `Tối đa ${MAX_ANSWER_LENGTH} ký tự` },
                                                    ]}
                                                >
                                                    <Input aria-label={`Đáp án ${index + 1}`} />
                                                </Form.Item>
                                                <Button
                                                    type="text"
                                                    danger
                                                    disabled={fields.length <= 1}
                                                    aria-label={`Bỏ đáp án ${index + 1}`}
                                                    onClick={() => remove(field.name)}
                                                >
                                                    Bỏ
                                                </Button>
                                            </div>
                                        ))}
                                        {fields.length < MAX_ACCEPTED_ANSWERS && (
                                            <Button className={styles.add} onClick={() => add('')}>Thêm đáp án</Button>
                                        )}
                                        <Form.ErrorList errors={errors} />
                                    </div>
                                )}
                            </Form.List>
                        </Form.Item>
                    ) : (
                        <Form.Item
                            name="correctOption"
                            label="Lựa chọn. Chọn nút tròn ở đáp án đúng."
                            rules={[{ required: true, message: 'Chọn đáp án đúng' }]}
                        >
                            <Radio.Group className={styles.options} ref={optionsRef}>
                                <Form.List name="options">
                                    {(fields, { add, remove }) => (
                                        <>
                                            {fields.map((field, index) => (
                                                <div key={field.key} className={styles.row}>
                                                    <Radio value={index} aria-label={`Lựa chọn ${LETTERS[index]} là đáp án đúng`} />
                                                    <span className={styles.letter}>{LETTERS[index]}</span>
                                                    <Form.Item
                                                        name={field.name}
                                                        className={styles.input}
                                                        rules={[
                                                            { required: true, whitespace: true, message: 'Nhập lựa chọn hoặc bỏ đi' },
                                                            { max: 500, message: 'Tối đa 500 ký tự' },
                                                        ]}
                                                    >
                                                        <Input aria-label={`Lựa chọn ${LETTERS[index]}`} />
                                                    </Form.Item>
                                                    <Button
                                                        type="text"
                                                        danger
                                                        disabled={fields.length <= MIN_OPTIONS}
                                                        aria-label={`Bỏ lựa chọn ${LETTERS[index]}`}
                                                        onClick={() => onRemove(field.name, remove)}
                                                    >
                                                        Bỏ
                                                    </Button>
                                                </div>
                                            ))}
                                            {fields.length < MAX_OPTIONS && (
                                                <Button className={styles.add} onClick={() => onAdd(add)}>Thêm lựa chọn</Button>
                                            )}
                                        </>
                                    )}
                                </Form.List>
                            </Radio.Group>
                        </Form.Item>
                    )}

                    {hasMath && (
                        <section className={styles.preview} aria-labelledby="question-preview">
                            <div id="question-preview" className={styles.previewTitle}>Xem trước</div>
                            <div className={styles.previewContent}><MathText text={content} /></div>
                            <QuestionOptions
                                question={shortAnswer
                                    ? { options: [], correctOption: null, acceptedAnswers }
                                    : { options, correctOption, acceptedAnswers: null }}
                            />
                        </section>
                    )}

                    {question !== null && (
                        <Typography.Paragraph type="secondary">
                            Đề đang dùng câu này sẽ thấy nội dung mới. Kỳ thi đã mở không bị ảnh hưởng.
                        </Typography.Paragraph>
                    )}

                    {save.error !== null && <Alert type="error" showIcon title={save.error.message} />}
                </Form>
            </div>
        </Modal>
    );
}
