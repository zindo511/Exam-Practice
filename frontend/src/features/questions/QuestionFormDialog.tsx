import { useRef, useState, type ClipboardEvent, type DragEvent, type ReactNode, type Ref } from 'react';
import { Alert, Button, Checkbox, Form, Input, Modal, Radio, Segmented, Tooltip } from 'antd';
import {
    CheckCircleFilled,
    CheckSquareOutlined,
    CloseOutlined,
    OrderedListOutlined,
    EditOutlined,
    EyeOutlined,
    FormOutlined,
    PictureOutlined,
    PlusOutlined,
    QuestionCircleOutlined,
    SwapOutlined,
} from '@ant-design/icons';
import { flushSync } from 'react-dom';
import { useMutation } from '@tanstack/react-query';
import { ExplanationBox } from '../../shared/ExplanationBox';
import { MathText } from '../../shared/math/MathText';
import {
    createQuestion,
    DIFFICULTIES,
    DIFFICULTY_LABELS,
    IMAGE_ACCEPT,
    MAX_ACCEPTED_ANSWERS,
    MAX_ANSWER_LENGTH,
    MAX_EXPLANATION_LENGTH,
    QUESTION_TYPE_LABELS,
    STATEMENT_LABELS,
    TRUE_FALSE_STATEMENTS,
    updateQuestion,
    type Difficulty,
    type Question,
    type QuestionInput,
    type QuestionType,
    type UploadedImage,
} from './api';
import styles from './QuestionFormDialog.module.css';
import { OptionImageSlot } from './OptionImageSlot';
import { QuestionOptions } from './QuestionOptions';
import { useSubjects } from './subjects';
import { TopicSelect } from './TopicSelect';
import { firstImage, useImageUpload } from './useImageUpload';

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;
const MAX_CONTENT_LENGTH = 2000;
const LETTERS = 'ABCDEF';

/** Đổi loại câu không xóa phần của loại kia, để đổi qua đổi lại không mất chữ đã gõ. */
type Fields = {
    type: QuestionType;
    content: string;
    options: string[];
    correctOption?: number;
    /** Đáp án đúng của câu nhiều đáp án (ADR-0033). */
    correctOptions: number[];
    acceptedAnswers: string[];
    /** 4 ý của câu đúng sai, để riêng với các lựa chọn trắc nghiệm (ADR-0034). */
    statements: string[];
    /** Đúng sai của từng ý; `null` là chưa chọn. */
    flags: (boolean | null)[];
    explanation: string;
    /** Chuyên đề và mức độ (ADR-0035); `null` là chưa phân loại. */
    topicId: number | null;
    difficulty: Difficulty | null;
};

type Props = {
    /** `null` là thêm câu mới. */
    question: Question | null;
    /** Chuyên đề chọn sẵn cho câu mới, ví dụ chuyên đề đang xem trong ngân hàng. */
    defaultTopicId?: number | null;
    onClose: () => void;
    /** Nhận câu vừa lưu, để màn soạn đề thêm ngay câu mới vào đề. */
    onSaved: (question: Question) => void;
};

const TYPE_OPTIONS = [
    { value: 'SINGLE_CHOICE', label: QUESTION_TYPE_LABELS.SINGLE_CHOICE, icon: <CheckSquareOutlined /> },
    { value: 'MULTIPLE_CHOICE', label: QUESTION_TYPE_LABELS.MULTIPLE_CHOICE, icon: <OrderedListOutlined /> },
    { value: 'TRUE_FALSE', label: QUESTION_TYPE_LABELS.TRUE_FALSE, icon: <SwapOutlined /> },
    { value: 'SHORT_ANSWER', label: QUESTION_TYPE_LABELS.SHORT_ANSWER, icon: <FormOutlined /> },
];

const MATH_HELP = 'Công thức toán gõ bằng LaTeX giữa hai dấu $, ví dụ $x^2 + 1$. '
    + 'Công thức đứng riêng một dòng dùng $$...$$. Muốn in đậm vài từ thì đặt giữa hai dấu **, ví dụ **không**. '
    + 'Code trong dòng đặt giữa hai dấu `, ví dụ `top = None`. Đoạn code đặt giữa hai dòng ``` để giữ nguyên thụt dòng.';

const ANSWER_RULES = [
    'Không phân biệt hoa thường, khoảng trắng thừa, dấu câu ở cuối.',
    'Số viết 0,5 hay 0.5 như nhau; không dùng dấu phân cách hàng nghìn.',
    'Vẫn phân biệt dấu tiếng Việt: muốn nhận cả "Ha Noi" thì thêm đáp án đó.',
];

/** Nhãn của một phần trong form, kèm chú thích ngắn bên phải. */
function FieldLabel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
    return (
        <span className={styles.label}>
            <span>{children}</span>
            {aside !== undefined && <span className={styles.labelAside}>{aside}</span>}
        </span>
    );
}

/**
 * Nhóm chọn đáp án đúng: radio cho câu một đáp án, checkbox cho câu nhiều đáp án. `value` và `onChange` do
 * `Form.Item` truyền vào.
 */
function ChoiceGroup({ multiple, className, groupRef, children, ...control }: {
    multiple: boolean;
    className?: string;
    groupRef: Ref<HTMLDivElement>;
    children: ReactNode;
    value?: unknown;
    onChange?: (value: unknown) => void;
}) {
    if (multiple) {
        return (
            <Checkbox.Group
                className={className}
                ref={groupRef}
                value={control.value as number[] | undefined}
                onChange={(value) => control.onChange?.(value)}
            >
                {children}
            </Checkbox.Group>
        );
    }
    return (
        <Radio.Group
            className={className}
            ref={groupRef}
            value={control.value}
            onChange={(event) => control.onChange?.(event.target.value)}
        >
            {children}
        </Radio.Group>
    );
}

/** Hộp thoại thêm và sửa câu hỏi. Mở mới mỗi lần, nên form luôn bắt đầu từ dữ liệu của câu đang chọn. */
export function QuestionFormDialog({ question, defaultTopicId = null, onClose, onSaved }: Props) {
    const [form] = Form.useForm<Fields>();
    const subjects = useSubjects().data ?? [];
    const optionsRef = useRef<HTMLDivElement>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState(false);

    // Ảnh của câu: tải lên ngay khi chọn file, lưu câu thì gửi kèm key (ADR-0023).
    const [image, setImage] = useState<UploadedImage | null>(
        question?.imageKey != null && question.imageUrl !== null ? { key: question.imageKey, url: question.imageUrl } : null,
    );
    const upload = useImageUpload(setImage);

    // Hình của từng lựa chọn và từng ý (ADR-0036), chạy song song với các ô chữ: thêm, bỏ lựa chọn thì đổi theo.
    const [optionImages, setOptionImages] = useState<(UploadedImage | null)[]>(() =>
        question !== null && question.type !== 'TRUE_FALSE' && question.options.length > 0
            ? imagesOf(question)
            : [null, null, null, null]);
    const [statementImages, setStatementImages] = useState<(UploadedImage | null)[]>(() =>
        question?.type === 'TRUE_FALSE' ? imagesOf(question) : Array<UploadedImage | null>(TRUE_FALSE_STATEMENTS).fill(null));

    /** Đổi hình một lựa chọn rồi kiểm tra lại ô chữ: có hình thì được để trống chữ. */
    function setOptionImage(field: 'options' | 'statements', index: number, value: UploadedImage | null): void {
        const setter = field === 'options' ? setOptionImages : setStatementImages;
        // Luật của ô chữ đọc hình lúc render, nên phải render xong hình mới rồi mới kiểm tra lại.
        flushSync(() => setter((current) => current.map((item, i) => (i === index ? value : item))));
        form.validateFields([[field, index]]).catch(() => undefined);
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
        const file = firstImage(data.files);
        if (file !== undefined) {
            event.preventDefault();
            upload.uploadFile(file);
        }
    }

    /** Kéo thả file ảnh vào ô hình. */
    function onDrop(event: DragEvent<HTMLElement>): void {
        event.preventDefault();
        setDragging(false);
        const file = firstImage(event.dataTransfer.files);
        if (file !== undefined && !upload.isPending) {
            upload.uploadFile(file);
        }
    }

    const type = Form.useWatch('type', form) ?? question?.type ?? 'SINGLE_CHOICE';
    const shortAnswer = type === 'SHORT_ANSWER';
    const multiple = type === 'MULTIPLE_CHOICE';
    const trueFalse = type === 'TRUE_FALSE';
    const content = Form.useWatch('content', form) ?? '';
    const options = (Form.useWatch('options', form) ?? []).map((option) => option ?? '');
    const correctOption = Form.useWatch('correctOption', form) ?? -1;
    const correctOptions = Form.useWatch('correctOptions', form) ?? [];
    const acceptedAnswers = (Form.useWatch('acceptedAnswers', form) ?? []).map((answer) => answer ?? '');
    const statements = (Form.useWatch('statements', form) ?? []).map((statement) => statement ?? '');
    const flags = (Form.useWatch('flags', form) ?? []).map((flag) => flag ?? null);
    const explanation = Form.useWatch('explanation', form) ?? '';

    const save = useMutation({
        mutationFn: (input: QuestionInput) =>
            question === null ? createQuestion(input) : updateQuestion(question.id, input),
        onSuccess: onSaved,
    });

    function submit(fields: Fields): void {
        const content = fields.content.trim();
        const imageKey = image?.key ?? null;
        const optionImageKeys = keysOf(optionImages);
        const statementImageKeys = keysOf(statementImages);
        const trimmedExplanation = fields.explanation.trim();
        const explanationValue = trimmedExplanation === '' ? null : trimmedExplanation;
        // Ant Design chỉ trả giá trị của các ô đang hiện, nên phần của loại câu khác có thể không có.
        const options = (fields.options ?? []).map((option) => option.trim());
        // Sửa câu là gửi lại đủ mọi trường: không gửi phân loại thì backend bỏ phân loại của câu.
        const classification = { topicId: fields.topicId ?? null, difficulty: fields.difficulty ?? null };
        if (fields.type === 'SHORT_ANSWER') {
            save.mutate({
                ...classification,
                type: 'SHORT_ANSWER',
                content,
                acceptedAnswers: fields.acceptedAnswers.map((a) => a.trim()),
                imageKey,
                explanation: explanationValue,
            });
        } else if (fields.type === 'TRUE_FALSE') {
            save.mutate({
                ...classification,
                type: 'TRUE_FALSE',
                content,
                options: fields.statements.map((statement) => statement.trim()),
                correctFlags: fields.flags.map((flag) => flag === true),
                imageKey,
                optionImageKeys: statementImageKeys,
                explanation: explanationValue,
            });
        } else if (fields.type === 'MULTIPLE_CHOICE') {
            save.mutate({
                ...classification,
                type: 'MULTIPLE_CHOICE',
                content,
                options,
                correctOptions: [...fields.correctOptions].sort((a, b) => a - b),
                imageKey,
                optionImageKeys,
                explanation: explanationValue,
            });
        } else {
            save.mutate({
                ...classification,
                type: 'SINGLE_CHOICE',
                content,
                options,
                correctOption: fields.correctOption ?? 0,
                imageKey,
                optionImageKeys,
                explanation: explanationValue,
            });
        }
    }

    /** Bỏ một lựa chọn thì đáp án đúng phía sau dồn lên; bỏ đúng đáp án đúng thì bắt chọn lại. */
    function onRemove(index: number, remove: (index: number) => void): void {
        const correct = form.getFieldValue('correctOption') as number | undefined;
        const corrects = (form.getFieldValue('correctOptions') as number[] | undefined) ?? [];
        remove(index);
        setOptionImages((current) => current.filter((_, i) => i !== index));
        if (correct === index) {
            form.setFieldValue('correctOption', undefined);
        } else if (correct !== undefined && correct > index) {
            form.setFieldValue('correctOption', correct - 1);
        }
        form.setFieldValue('correctOptions', corrects
            .filter((option) => option !== index)
            .map((option) => (option > index ? option - 1 : option)));
    }

    /** Thêm một ô rồi đưa con trỏ vào ô đó. */
    function onAdd(add: (value: string) => void, withImage = false): void {
        add('');
        if (withImage) {
            setOptionImages((current) => [...current, null]);
        }
        setTimeout(() => {
            const inputs = optionsRef.current?.querySelectorAll<HTMLInputElement>('input[type="text"]');
            inputs?.[inputs.length - 1]?.focus();
        });
    }

    const initialValues: Fields = {
        type: question?.type ?? 'SINGLE_CHOICE',
        content: question?.content ?? '',
        options: question !== null && question.type !== 'TRUE_FALSE' && question.options.length > 0
            ? question.options
            : ['', '', '', ''],
        correctOption: question?.correctOption ?? 0,
        correctOptions: question?.correctOptions ?? [],
        acceptedAnswers: question?.acceptedAnswers ?? [''],
        statements: question?.type === 'TRUE_FALSE' ? question.options : Array<string>(TRUE_FALSE_STATEMENTS).fill(''),
        flags: question?.correctFlags ?? Array<boolean | null>(TRUE_FALSE_STATEMENTS).fill(null),
        explanation: question?.explanation ?? '',
        topicId: question === null ? defaultTopicId : question.topicId,
        difficulty: question?.difficulty ?? null,
    };
    // Câu mới bắt buộc phân loại (ADR-0035); câu cũ chưa phân loại vẫn sửa được mà không phải phân loại ngay.
    const classifyRequired = question === null;

    const trimmedContent = content.trim();
    const trimmedExplanation = explanation.trim();
    const hasPreview = trimmedContent !== '';
    const imageAlt = hasPreview
        ? `Hình minh họa cho câu hỏi: ${trimmedContent.slice(0, 60)}${trimmedContent.length > 60 ? '…' : ''}`
        : 'Hình minh họa của câu hỏi đang soạn';

    return (
        <Modal
            open
            title={question === null ? 'Thêm câu hỏi' : 'Sửa câu hỏi'}
            width={760}
            okText="Lưu câu hỏi"
            cancelText="Hủy"
            confirmLoading={save.isPending}
            okButtonProps={{ disabled: upload.isPending }}
            onOk={() => form.submit()}
            onCancel={onClose}
            mask={{ closable: false }}
        >
            <div className={styles.body} onPaste={onPaste}>
                {/* Đặt ngoài Form: Ant Design có `.ant-form input[type=file] { display: block }`, thắng cả `hidden`. */}
                <input
                    ref={fileRef}
                    type="file"
                    accept={IMAGE_ACCEPT}
                    hidden
                    aria-hidden="true"
                    tabIndex={-1}
                    onChange={upload.onPick}
                />
                {question !== null && (
                    <Alert
                        className={styles.notice}
                        type="info"
                        showIcon
                        icon={<EditOutlined />}
                        title="Đề đang dùng câu này sẽ thấy nội dung mới. Kỳ thi đã mở không bị ảnh hưởng."
                    />
                )}

                <Form<Fields> form={form} layout="vertical" requiredMark={false} initialValues={initialValues} onFinish={submit}>
                    <Form.Item name="type" label={<FieldLabel>Loại câu</FieldLabel>}>
                        <Segmented block options={TYPE_OPTIONS} className={styles.type} />
                    </Form.Item>

                    <div className={styles.classification}>
                        <Form.Item
                            name="topicId"
                            label={<FieldLabel aside={classifyRequired ? undefined : 'Không bắt buộc'}>Chuyên đề</FieldLabel>}
                            rules={classifyRequired ? [{ required: true, message: 'Chọn chuyên đề' }] : []}
                            extra={subjects.length === 0
                                ? 'Chưa có chuyên đề: tạo môn và chuyên đề ở cột bên trái trang Ngân hàng câu hỏi.'
                                : undefined}
                        >
                            <TopicSelect subjects={subjects} aria-label="Chuyên đề" />
                        </Form.Item>
                        <Form.Item
                            name="difficulty"
                            label={<FieldLabel aside={classifyRequired ? undefined : 'Không bắt buộc'}>Mức độ</FieldLabel>}
                            rules={classifyRequired ? [{ required: true, message: 'Chọn mức độ' }] : []}
                        >
                            <Segmented<Difficulty>
                                aria-label="Mức độ"
                                options={DIFFICULTIES.map((value) => ({ value, label: DIFFICULTY_LABELS[value] }))}
                            />
                        </Form.Item>
                    </div>

                    <Form.Item
                        name="content"
                        label={(
                            <FieldLabel
                                aside={(
                                    <Tooltip title={MATH_HELP}>
                                        <button type="button" className={styles.help}>
                                            <QuestionCircleOutlined aria-hidden="true" /> Gõ công thức, code
                                        </button>
                                    </Tooltip>
                                )}
                            >
                                Nội dung câu hỏi
                            </FieldLabel>
                        )}
                        rules={[
                            { required: true, whitespace: true, message: 'Nhập nội dung câu hỏi' },
                            { max: MAX_CONTENT_LENGTH, message: `Tối đa ${MAX_CONTENT_LENGTH} ký tự` },
                        ]}
                    >
                        <Input.TextArea
                            autoSize={{ minRows: 3, maxRows: 10 }}
                            autoFocus
                            showCount
                            maxLength={MAX_CONTENT_LENGTH}
                            placeholder={trueFalse
                                ? 'Đoạn dẫn, ví dụ: Cho hàm số $f(x) = x^3 - 3x$. Xét tính đúng sai của các mệnh đề sau.'
                                : 'Ví dụ: Nghiệm của phương trình $2x - 6 = 0$ là'}
                        />
                    </Form.Item>

                    <div className={styles.field}>
                        <FieldLabel aside="Không bắt buộc">Hình</FieldLabel>
                        {image === null ? (
                            <button
                                type="button"
                                aria-label="Chọn file hình"
                                className={`${styles.dropzone} ${dragging ? styles.dropzoneActive : ''}`}
                                onClick={() => fileRef.current?.click()}
                                onDragOver={(event) => {
                                    event.preventDefault();
                                    setDragging(true);
                                }}
                                onDragLeave={() => setDragging(false)}
                                onDrop={onDrop}
                            >
                                <PictureOutlined aria-hidden="true" className={styles.dropzoneIcon} />
                                <span className={styles.dropzoneText}>
                                    {upload.isPending ? 'Đang tải ảnh lên…' : <>Kéo thả, dán (Ctrl+V) hoặc <u>chọn ảnh</u></>}
                                </span>
                                <span className={styles.dropzoneHint}>
                                    PNG, JPEG, WebP, SVG · tối đa 2 MB · hình TikZ: xuất SVG trên Overleaf rồi tải lên
                                </span>
                            </button>
                        ) : (
                            <div className={styles.imagePreview}>
                                <img src={image.url} alt={imageAlt} />
                                <div className={styles.imageActions}>
                                    <Button size="small" loading={upload.isPending} onClick={() => fileRef.current?.click()}>
                                        Đổi hình
                                    </Button>
                                    <Button size="small" danger disabled={upload.isPending} onClick={() => setImage(null)}>
                                        Bỏ hình
                                    </Button>
                                </div>
                            </div>
                        )}
                        {upload.error !== null && <Alert role="alert" type="error" showIcon title={upload.error} />}
                    </div>

                    {trueFalse ? (
                        <Form.Item
                            label={<FieldLabel aside="Chọn Đúng hoặc Sai cho từng ý">Bốn ý</FieldLabel>}
                            extra="Học sinh đúng 1, 2, 3, 4 ý được 0,1; 0,25; 0,5; 1 lần điểm câu. Thứ tự 4 ý không bị đảo."
                        >
                            <div className={styles.choices}>
                                {STATEMENT_LABELS.split('').map((label, index) => (
                                    <div key={label} className={styles.statement}>
                                        <span className={styles.statementLabel} aria-hidden="true">{label})</span>
                                        <Form.Item
                                            name={['statements', index]}
                                            className={styles.choiceInput}
                                            rules={[
                                                textOrImage(statementImages[index] ?? null, `Nhập ý ${label} hoặc thêm hình`),
                                                { max: 500, message: 'Tối đa 500 ký tự' },
                                            ]}
                                        >
                                            <Input variant="borderless" placeholder={`Ý ${label}`} aria-label={`Ý ${label}`} />
                                        </Form.Item>
                                        <OptionImageSlot
                                            label={`ý ${label}`}
                                            image={statementImages[index] ?? null}
                                            onChange={(value) => setOptionImage('statements', index, value)}
                                        />
                                        <Form.Item
                                            name={['flags', index]}
                                            className={styles.flag}
                                            rules={[{
                                                validator: async (_, value: boolean | null | undefined) => {
                                                    if (value == null) {
                                                        throw new Error('Chọn Đúng hoặc Sai');
                                                    }
                                                },
                                            }]}
                                        >
                                            <Radio.Group
                                                optionType="button"
                                                buttonStyle="solid"
                                                size="small"
                                                aria-label={`Ý ${label} đúng hay sai`}
                                                options={[{ value: true, label: 'Đúng' }, { value: false, label: 'Sai' }]}
                                            />
                                        </Form.Item>
                                    </div>
                                ))}
                            </div>
                        </Form.Item>
                    ) : shortAnswer ? (
                        <Form.Item
                            label={(
                                <FieldLabel
                                    aside={(
                                        <Tooltip
                                            title={<ul className={styles.rules}>{ANSWER_RULES.map((rule) => <li key={rule}>{rule}</li>)}</ul>}
                                        >
                                            <button type="button" className={styles.help}>
                                                <QuestionCircleOutlined aria-hidden="true" /> Cách so đáp án
                                            </button>
                                        </Tooltip>
                                    )}
                                >
                                    Đáp án chấp nhận được
                                </FieldLabel>
                            )}
                            extra="Học sinh gõ khớp một trong các đáp án là đúng."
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
                                    <div className={styles.choices} ref={optionsRef}>
                                        {fields.map((field, index) => (
                                            <div key={field.key} className={`${styles.choice} ${styles.choiceCorrect}`}>
                                                <CheckCircleFilled aria-hidden="true" className={styles.answerIcon} />
                                                <Form.Item
                                                    name={field.name}
                                                    className={styles.choiceInput}
                                                    rules={[
                                                        { required: true, whitespace: true, message: 'Nhập đáp án hoặc bỏ đi' },
                                                        { max: MAX_ANSWER_LENGTH, message: `Tối đa ${MAX_ANSWER_LENGTH} ký tự` },
                                                    ]}
                                                >
                                                    <Input
                                                        variant="borderless"
                                                        placeholder={index === 0 ? 'Ví dụ: Hà Nội' : 'Cách viết khác cũng được chấp nhận'}
                                                        aria-label={`Đáp án ${index + 1}`}
                                                    />
                                                </Form.Item>
                                                <Button
                                                    type="text"
                                                    size="small"
                                                    icon={<CloseOutlined />}
                                                    className={styles.remove}
                                                    disabled={fields.length <= 1}
                                                    aria-label={`Bỏ đáp án ${index + 1}`}
                                                    title="Bỏ đáp án"
                                                    onClick={() => remove(field.name)}
                                                />
                                            </div>
                                        ))}
                                        {fields.length < MAX_ACCEPTED_ANSWERS && (
                                            <Button type="dashed" block icon={<PlusOutlined />} onClick={() => onAdd(add)}>
                                                Thêm cách viết đáp án
                                            </Button>
                                        )}
                                        <Form.ErrorList errors={errors} />
                                    </div>
                                )}
                            </Form.List>
                        </Form.Item>
                    ) : (
                        <Form.Item
                            name={multiple ? 'correctOptions' : 'correctOption'}
                            label={(
                                <FieldLabel aside={multiple ? 'Bấm chữ cái để chọn mọi đáp án đúng' : 'Bấm chữ cái để chọn đáp án đúng'}>
                                    Các lựa chọn
                                </FieldLabel>
                            )}
                            extra={multiple ? 'Học sinh phải chọn đúng hết các đáp án đúng mới được điểm câu này.' : undefined}
                            rules={multiple
                                ? [{ required: true, type: 'array', min: 1, message: 'Chọn ít nhất một đáp án đúng' }]
                                : [{ required: true, message: 'Chọn đáp án đúng' }]}
                        >
                            <ChoiceGroup multiple={multiple} className={styles.choices} groupRef={optionsRef}>
                                <Form.List name="options">
                                    {(fields, { add, remove }) => (
                                        <>
                                            {fields.map((field, index) => {
                                                const correct = multiple ? correctOptions.includes(index) : correctOption === index;
                                                const letterLabel = correct ? <CheckCircleFilled aria-hidden="true" /> : LETTERS[index];
                                                const letterAria = `Lựa chọn ${LETTERS[index]} là đáp án đúng`;
                                                return (
                                                    <div
                                                        key={field.key}
                                                        className={`${styles.choice} ${correct ? styles.choiceCorrect : ''}`}
                                                    >
                                                        {multiple ? (
                                                            <Checkbox value={index} className={styles.letter} aria-label={letterAria}>
                                                                {letterLabel}
                                                            </Checkbox>
                                                        ) : (
                                                            <Radio value={index} className={styles.letter} aria-label={letterAria}>
                                                                {letterLabel}
                                                            </Radio>
                                                        )}
                                                        <Form.Item
                                                            name={field.name}
                                                            className={styles.choiceInput}
                                                            rules={[
                                                                textOrImage(optionImages[index] ?? null, 'Nhập lựa chọn, thêm hình hoặc bỏ đi'),
                                                                { max: 500, message: 'Tối đa 500 ký tự' },
                                                            ]}
                                                        >
                                                            <Input
                                                                variant="borderless"
                                                                placeholder={optionImages[index] != null
                                                                    ? `Lựa chọn ${LETTERS[index]} (có thể để trống, đã có hình)`
                                                                    : `Lựa chọn ${LETTERS[index]}`}
                                                                aria-label={`Lựa chọn ${LETTERS[index]}`}
                                                            />
                                                        </Form.Item>
                                                        <OptionImageSlot
                                                            label={`lựa chọn ${LETTERS[index]}`}
                                                            image={optionImages[index] ?? null}
                                                            onChange={(value) => setOptionImage('options', index, value)}
                                                        />
                                                        {correct && <span className={styles.correctTag}>Đáp án đúng</span>}
                                                        <Button
                                                            type="text"
                                                            size="small"
                                                            icon={<CloseOutlined />}
                                                            className={styles.remove}
                                                            disabled={fields.length <= MIN_OPTIONS}
                                                            aria-label={`Bỏ lựa chọn ${LETTERS[index]}`}
                                                            title="Bỏ lựa chọn"
                                                            onClick={() => onRemove(field.name, remove)}
                                                        />
                                                    </div>
                                                );
                                            })}
                                            {fields.length < MAX_OPTIONS && (
                                                <Button type="dashed" block icon={<PlusOutlined />} onClick={() => onAdd(add, true)}>
                                                    Thêm lựa chọn
                                                </Button>
                                            )}
                                        </>
                                    )}
                                </Form.List>
                            </ChoiceGroup>
                        </Form.Item>
                    )}

                    <Form.Item
                        name="explanation"
                        label={<FieldLabel aside="Không bắt buộc">Lời giải / Giải thích</FieldLabel>}
                        extra="Hỗ trợ công thức LaTeX ($...$), code trong dòng (`...`) và khối code giữa hai dòng ```. Tránh viết 'Chọn A' vì đáp án có thể bị đảo; hãy giải thích trực tiếp giá trị hoặc nội dung đáp án đúng."
                        rules={[{ max: MAX_EXPLANATION_LENGTH, message: `Tối đa ${MAX_EXPLANATION_LENGTH} ký tự` }]}
                    >
                        <Input.TextArea
                            className={styles.countedTextarea}
                            autoSize={{ minRows: 2, maxRows: 8 }}
                            showCount
                            maxLength={MAX_EXPLANATION_LENGTH}
                            placeholder="Ví dụ: Chuyển vế ta được $2x = 6 \Rightarrow x = 3$."
                        />
                    </Form.Item>

                    {hasPreview && (
                        <section className={styles.preview} aria-labelledby="question-preview">
                            <div id="question-preview" className={styles.previewTitle}>
                                <EyeOutlined aria-hidden="true" /> Xem trước
                            </div>
                            <div className={styles.previewContent}><MathText text={content} /></div>
                            <QuestionOptions
                                question={trueFalse
                                    ? { options: statements, correctOption: null, correctFlags: flags, acceptedAnswers: null, optionImageUrls: urlsOf(statementImages) }
                                    : shortAnswer
                                    ? { options: [], correctOption: null, acceptedAnswers }
                                    : multiple
                                        ? { options, correctOption: null, correctOptions, acceptedAnswers: null, optionImageUrls: urlsOf(optionImages) }
                                        : { options, correctOption, acceptedAnswers: null, optionImageUrls: urlsOf(optionImages) }}
                            />
                            {trimmedExplanation !== '' && (
                                <div className={styles.previewExplanation}>
                                    <ExplanationBox text={explanation} compact />
                                </div>
                            )}
                        </section>
                    )}

                    {save.error !== null && <Alert role="alert" type="error" showIcon title={save.error.message} />}
                </Form>
            </div>
        </Modal>
    );
}

/** Hình đã có của từng lựa chọn khi mở câu để sửa. */
function imagesOf(question: Question): (UploadedImage | null)[] {
    return question.options.map((_, index) => {
        const key = question.optionImageKeys?.[index] ?? null;
        const url = question.optionImageUrls?.[index] ?? null;
        return key !== null && url !== null ? { key, url } : null;
    });
}

/** Key gửi lên; không lựa chọn nào có hình thì gửi `null` (ADR-0036). */
function keysOf(images: (UploadedImage | null)[]): (string | null)[] | null {
    return images.some((image) => image !== null) ? images.map((image) => image?.key ?? null) : null;
}

function urlsOf(images: (UploadedImage | null)[]): (string | null)[] | null {
    return images.some((image) => image !== null) ? images.map((image) => image?.url ?? null) : null;
}

/** Lựa chọn phải có chữ, trừ khi đã có hình (ADR-0036). */
function textOrImage(image: UploadedImage | null, message: string) {
    return {
        validator: async (_: unknown, value: string | undefined) => {
            if (image === null && (value ?? '').trim() === '') {
                throw new Error(message);
            }
        },
    };
}
