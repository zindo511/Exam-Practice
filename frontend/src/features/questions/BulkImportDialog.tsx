import { useMemo, useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { PictureOutlined } from '@ant-design/icons';
import { Alert, Button, Checkbox, Input, Modal, Select } from 'antd';
import { useIsMutating, useMutation, useQuery } from '@tanstack/react-query';
import { ExplanationBox } from '../../shared/ExplanationBox';
import { MathText } from '../../shared/math/MathText';
import { OptionImage, QuestionImage } from '../../shared/QuestionImage';
import { useDebouncedValue } from '../../shared/useDebouncedValue';
import {
    createQuestions, DIFFICULTIES, DIFFICULTY_LABELS, findDuplicates, IMAGE_ACCEPT, STATEMENT_LABELS, type Difficulty, type Question,
    type QuestionInput, type UploadedImage,
} from './api';
import { useSubjects } from './subjects';
import { TopicSelect } from './TopicSelect';
import styles from './BulkImportDialog.module.css';
import { toMarks } from './duplicates';
import { isCorrectOption } from './optionKeys';
import { blankOptionErrors, MAX_OPTIONS, parseQuestions, type ParsedQuestion } from './parseQuestions';
import { AcceptedAnswers, TrueFalseStatements } from './QuestionOptions';
import { firstImage, IMAGE_UPLOAD_KEY, useImageUpload } from './useImageUpload';

const LETTERS = 'ABCDEF';

/** Số câu tối đa mỗi lần nhập, bằng giới hạn của API. */
export const MAX_IMPORT = 100;

const EXAMPLE = `Câu 1: Đạo hàm của hàm số y = sin x là
A. −sin x
B. −cos x
C. cos x
D. tan x
Đáp án: C
Mức độ: Biết
Lời giải: Theo bảng đạo hàm cơ bản, $(\\sin x)' = \\cos x$.

Câu 2: 2 + 18 bằng bao nhiêu?
A. 20
B. 21
C. 19
Đáp án: A

Câu 3: Thủ đô của Việt Nam là thành phố nào?
Đáp án: Hà Nội | Ha Noi

Câu 4: Những số nào là số nguyên tố?
A. 2
B. 4
C. 7
D. 9
Đáp án: A, C

Câu 5: Cho hàm số $f(x) = x^2$. Xét tính đúng sai của các mệnh đề sau.
a) $f(1) = 1$
b) $f$ đồng biến trên $\\mathbb{R}$
c) $f(-x) = f(x)$ với mọi $x$
d) $f(x) \\ge 0$ với mọi $x$
Đáp án: Đ S Đ Đ`;

/** Hình của một câu đang nhập: hình chung của câu và hình của từng lựa chọn, từng ý (ADR-0036). */
type Images = { question: UploadedImage | null; options: (UploadedImage | null)[] };

const NO_IMAGES: Images = { question: null, options: [] };

/** Câu đã đọc được, không còn lỗi, thành dữ liệu gửi lên. */
function toInput(q: ParsedQuestion, images: Images): QuestionInput {
    const common = { content: q.content, imageKey: images.question?.key ?? null, explanation: q.explanation };
    if (q.type === 'SHORT_ANSWER') {
        return { ...common, type: 'SHORT_ANSWER', acceptedAnswers: q.acceptedAnswers };
    }
    // Lấy theo số lựa chọn hiện có: bớt lựa chọn sau khi gắn hình thì hình thừa không được gửi.
    const keys = q.options.map((_, index) => images.options[index]?.key ?? null);
    const choices = { ...common, options: q.options, optionImageKeys: keys.some((key) => key !== null) ? keys : null };
    if (q.type === 'TRUE_FALSE') {
        return { ...choices, type: 'TRUE_FALSE', correctFlags: q.correctFlags! };
    }
    if (q.type === 'MULTIPLE_CHOICE') {
        return { ...choices, type: 'MULTIPLE_CHOICE', correctOptions: q.correctOptions! };
    }
    return { ...choices, type: 'SINGLE_CHOICE', correctOption: q.correctOption! };
}

/**
 * Ô hình của một câu, hay của một lựa chọn, trong danh sách xem trước. Dán ảnh (Ctrl+V) cần biết dán vào đâu, nên bấm
 * vào ô đó trước rồi mới dán; cũng kéo thả hoặc chọn file được.
 */
function ImageCell({ label, image, compact = false, iconOnly = false, onChange }: {
    /** "câu 3", "lựa chọn A của câu 3": dùng trong nhãn cho trình đọc màn hình. */
    label: string;
    image: UploadedImage | null;
    /** Ô nhỏ nằm trong dòng lựa chọn. */
    compact?: boolean;
    /** Chưa có hình thì chỉ hiện biểu tượng, để lựa chọn đã có chữ không dài thêm. */
    iconOnly?: boolean;
    onChange: (image: UploadedImage | null) => void;
}) {
    const fileRef = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState(false);
    const upload = useImageUpload(onChange);

    function take(files: FileList): boolean {
        const file = firstImage(files);
        if (file === undefined || upload.isPending) {
            return false;
        }
        upload.uploadFile(file);
        return true;
    }

    return (
        <div className={compact ? styles.imageCompact : styles.image}>
            <div
                className={[
                    styles.imageDrop,
                    image === null ? styles.imageDropEmpty : '',
                    dragging ? styles.imageDropActive : '',
                ].join(' ')}
                onPaste={(event: ClipboardEvent<HTMLDivElement>) => {
                    if (take(event.clipboardData.files)) {
                        event.preventDefault();
                    }
                }}
                onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event: DragEvent<HTMLDivElement>) => {
                    event.preventDefault();
                    setDragging(false);
                    take(event.dataTransfer.files);
                }}
            >
                {image === null ? (
                    <>
                        <button
                            type="button"
                            className={styles.imageTrigger}
                            title={`Thêm hình cho ${label}`}
                            aria-label={`Thêm hình cho ${label}: nhấn để dán Ctrl+V hoặc chọn file`}
                            onClick={(event) => event.currentTarget.focus()}
                        >
                            <PictureOutlined aria-hidden="true" className={styles.imageIcon} />
                            {(!iconOnly || upload.isPending) && (
                                <span className={styles.imageAdd}>{upload.isPending ? 'Đang tải ảnh lên…' : compact ? 'Thêm hình' : 'Thêm hình cho câu'}</span>
                            )}
                        </button>
                        {/* Chỉ hiện khi bấm vào nút hoặc đang kéo ảnh tới, để câu không có hình chỉ chiếm một dòng nhỏ. */}
                        <span className={styles.imageHintFocus}>
                            {dragging ? 'Thả ảnh vào đây' : (
                                <>
                                    Ctrl+V để dán, kéo thả ảnh vào, hoặc{' '}
                                    <button
                                        type="button"
                                        className={styles.pickLink}
                                        aria-label={`Chọn file hình cho ${label}`}
                                        onClick={() => fileRef.current?.click()}
                                    >
                                        chọn file
                                    </button>
                                </>
                            )}
                        </span>
                    </>
                ) : (
                    <>
                        {compact
                            ? <OptionImage url={image.url} alt={`Hình của ${label}`} thumbnail />
                            : <QuestionImage url={image.url} alt={`Hình của ${label}`} thumbnail />}
                        {!compact && (
                            <span className={styles.imageHint}>
                                {upload.isPending ? 'Đang tải ảnh lên…' : 'Ctrl+V hoặc kéo thả để thay hình'}
                            </span>
                        )}
                        <span className={styles.imageActions}>
                            <Button
                                size="small"
                                loading={upload.isPending}
                                aria-label={`Đổi hình cho ${label}`}
                                onClick={() => fileRef.current?.click()}
                            >
                                Đổi hình
                            </Button>
                            <Button
                                size="small"
                                type="text"
                                danger
                                disabled={upload.isPending}
                                aria-label={`Bỏ hình của ${label}`}
                                onClick={() => onChange(null)}
                            >
                                Bỏ hình
                            </Button>
                        </span>
                    </>
                )}
            </div>
            <input
                ref={fileRef}
                type="file"
                accept={IMAGE_ACCEPT}
                className={styles.fileInput}
                tabIndex={-1}
                aria-hidden="true"
                onChange={upload.onPick}
            />
            {upload.error !== null && <div role="alert" className={styles.imageError}>{upload.error}</div>}
        </div>
    );
}

type Props = {
    /**
     * Số chỗ còn trống trong đề, khi mở từ màn soạn đề: các câu nhập xong được thêm thẳng vào đề, nên
     * không được nhiều hơn số này. Bỏ trống khi mở từ trang Ngân hàng câu hỏi.
     */
    examRemaining?: number;
    /** Chữ trên nút lưu sau số câu, ví dụ "và thêm vào đề". */
    saveSuffix?: string;
    /** Chuyên đề chọn sẵn cho cả lô, ví dụ chuyên đề đang xem trong ngân hàng (ADR-0035). */
    defaultTopicId?: number | null;
    onClose: () => void;
    onSaved: (questions: Question[]) => void;
};

/**
 * Dán nhiều câu theo định dạng quy ước, xem trước từng câu và lỗi, rồi lưu cả lô trong một lần gọi API.
 * Định dạng: xem {@link parseQuestions}.
 */
export function BulkImportDialog({ examRemaining, saveSuffix, defaultTopicId = null, onClose, onSaved }: Props) {
    const [text, setText] = useState('');
    const subjects = useSubjects().data ?? [];
    /** Phân loại chung cho mọi câu của lô; để trống là câu chưa phân loại, phân loại sau trong ngân hàng. */
    const [topicId, setTopicId] = useState<number | null>(defaultTopicId);
    const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
    // Tách lại sau khi ngừng gõ một chút, để danh sách xem trước không nhảy theo từng phím.
    const settled = useDebouncedValue(text, 250);
    const parsed = useMemo(() => parseQuestions(settled), [settled]);
    /**
     * Hình gắn theo nội dung câu chứ không theo vị trí: thêm hay bớt câu phía trên thì hình không nhảy sang câu
     * khác. Các câu cùng nội dung (ví dụ "Hình nào là đồ thị của hàm số?") phân biệt bằng lần xuất hiện. Sửa nội
     * dung câu thì phải gắn lại hình.
     */
    const [images, setImages] = useState<Map<string, Images>>(new Map());
    const imageKeys = useMemo(() => contentKeys(parsed), [parsed]);
    const imagesAt = (index: number): Images => images.get(imageKeys[index]!) ?? NO_IMAGES;
    const errorsOf = parsed.map((q, index) => [
        ...q.errors,
        ...blankOptionErrors(q, (option) => imagesAt(index).options[option] != null),
    ]);
    const invalidCount = errorsOf.filter((errors) => errors.length > 0).length;
    const uploading = useIsMutating({ mutationKey: IMAGE_UPLOAD_KEY }) > 0;

    function changeImages(index: number, change: (current: Images) => Images): void {
        const key = imageKeys[index]!;
        setImages((old) => new Map(old).set(key, change(old.get(key) ?? NO_IMAGES)));
    }

    function setOptionImage(index: number, option: number, image: UploadedImage | null): void {
        changeImages(index, (current) => ({
            ...current,
            options: Array.from({ length: MAX_OPTIONS }, (_, i) => (i === option ? image : current.options[i] ?? null)),
        }));
    }

    const forExam = examRemaining !== undefined;
    const max = forExam ? Math.min(examRemaining, MAX_IMPORT) : MAX_IMPORT;
    const tooMany = parsed.length > max;
    const limitText = forExam
        ? `Đề còn chỗ cho ${max} câu nữa (tối đa ${MAX_IMPORT} câu một đề).`
        : `Tối đa ${MAX_IMPORT} câu mỗi lần.`;
    const tooManyText = forExam
        ? `Đề chỉ còn chỗ cho ${max} câu, bớt ${parsed.length - max} câu rồi lưu.`
        : `Mỗi lần chỉ nhập được tối đa ${MAX_IMPORT} câu, bớt ${parsed.length - max} câu rồi lưu.`;

    // Hỏi backend câu nào trùng (đã có trong ngân hàng, hoặc lặp lại trong đoạn dán). Lỗi thì vẫn cho nhập, chỉ
    // không đánh dấu được. Gửi cả câu đang có lỗi để vị trí trong kết quả khớp với danh sách xem trước.
    const checkInput = parsed.map((q) => ({ content: q.content, options: q.options }));
    const duplicates = useQuery({
        queryKey: ['question-duplicates', checkInput],
        queryFn: () => findDuplicates(checkInput),
        enabled: parsed.length > 0 && !tooMany && settled === text,
    });
    const marks = toMarks(parsed.length, duplicates.data ?? []);
    const bankCount = marks.filter((mark) => mark?.kind === 'bank').length;
    const batchCount = marks.filter((mark) => mark?.kind === 'batch').length;
    const [skipDuplicates, setSkipDuplicates] = useState(true);
    /** Vị trí các câu trùng, để liệt kê trong cảnh báo. */
    const duplicateIndexes = marks.flatMap((mark, index) => (mark === null ? [] : [index]));
    /** Câu vừa được bấm trong danh sách câu trùng, tô viền để dễ thấy sau khi cuộn tới. */
    const [focused, setFocused] = useState<number | null>(null);

    function jumpTo(index: number): void {
        setFocused(index);
        document.getElementById(`bulk-item-${index}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    /** Vị trí các câu sẽ được tạo mới. */
    const toCreate = parsed.map((_, index) => index).filter((index) => !skipDuplicates || marks[index] === null);
    // Từ màn soạn đề: câu đã có trong ngân hàng được thêm thẳng vào đề thay vì tạo bản sao.
    const reused = skipDuplicates ? bankCount : 0;

    const save = useMutation({
        mutationFn: async () => {
            const created = toCreate.length === 0 ? [] : await createQuestions(toCreate.map((index) => {
                const q = parsed[index]!;
                // Mức độ ghi riêng ở câu được ưu tiên hơn mức độ chung của cả lô.
                return { ...toInput(q, imagesAt(index)), topicId, difficulty: q.difficulty ?? difficulty };
            }));
            // Giữ thứ tự đoạn dán: câu tạo mới, hoặc câu có sẵn trong ngân hàng; câu lặp lại trong đoạn dán thì bỏ.
            const byIndex = new Map(toCreate.map((index, i) => [index, created[i]!]));
            return parsed.flatMap((_, index) => {
                const mark = marks[index];
                const made = byIndex.get(index);
                if (made !== undefined) {
                    return [made];
                }
                return mark?.kind === 'bank' ? [mark.question] : [];
            });
        },
        onSuccess: onSaved,
    });

    const checked = settled === text && !duplicates.isFetching;
    const hasWork = toCreate.length > 0 || (forExam && reused > 0);
    const canSave = parsed.length > 0 && invalidCount === 0 && !tooMany && checked && hasWork && !uploading;
    const saveText = forExam && reused > 0
        ? `Lưu ${toCreate.length} câu mới, thêm ${toCreate.length + reused} câu vào đề`
        : `Lưu ${toCreate.length} câu${saveSuffix === undefined ? '' : ` ${saveSuffix}`}`;

    return (
        <Modal
            open
            centered
            width="min(1360px, calc(100vw - 32px))"
            title="Nhập nhiều câu hỏi"
            onCancel={onClose}
            mask={{ closable: false }}
            footer={(
                <div className={styles.footer}>
                    <Button onClick={onClose}>Hủy</Button>
                    <Button type="primary" disabled={!canSave} loading={save.isPending} onClick={() => save.mutate()}>
                        {parsed.length === 0 ? 'Lưu' : saveText}
                    </Button>
                </div>
            )}
        >
            <div className={styles.body}>
            <div className={styles.columns}>
                <div className={styles.inputColumn}>
                    <div className={styles.classification}>
                        <span className={styles.label}>Phân loại cho cả lô <span className={styles.optional}>(không bắt buộc)</span></span>
                        <div className={styles.classificationFields}>
                            <TopicSelect
                                subjects={subjects}
                                value={topicId}
                                onChange={setTopicId}
                                aria-label="Chuyên đề cho cả lô"
                                placeholder="Chuyên đề"
                            />
                            <Select<Difficulty>
                                aria-label="Mức độ cho cả lô"
                                allowClear
                                placeholder="Mức độ"
                                value={difficulty ?? undefined}
                                onChange={(value) => setDifficulty(value ?? null)}
                                options={DIFFICULTIES.map((value) => ({ value, label: DIFFICULTY_LABELS[value] }))}
                            />
                        </div>
                    </div>
                    <label htmlFor="bulk-text" className={styles.label}>Dán các câu hỏi vào đây</label>
                    <Input.TextArea
                        id="bulk-text"
                        className={styles.textarea}
                        rows={16}
                        autoFocus
                        value={text}
                        placeholder={EXAMPLE}
                        aria-describedby="bulk-format"
                        onChange={(e) => setText(e.target.value)}
                    />
                    <details className={styles.format}>
                        <summary>Định dạng câu hỏi (bấm để xem)</summary>
                        <ul id="bulk-format" className={styles.rules}>
                            <li>Các câu cách nhau bằng một dòng trống.</li>
                            <li>Đầu câu ghi <code>Câu 1:</code>, <code>1.</code> hoặc không ghi số đều được.</li>
                            <li>Lựa chọn bắt đầu bằng <code>A.</code>, <code>B.</code>… (hoặc <code>a)</code>), từ 2 đến 6 lựa chọn.</li>
                            <li>Cuối mỗi câu có dòng <code>Đáp án: C</code>. Câu <b>nhiều đáp án</b> ghi nhiều chữ cái, ví dụ <code>Đáp án: A, C</code>; học sinh phải chọn đúng hết mới có điểm.</li>
                            <li>
                                Câu <b>đúng sai</b>: đúng 4 ý <code>a)</code>, <code>b)</code>, <code>c)</code>, <code>d)</code>,
                                đáp án ghi Đ hoặc S cho từng ý, ví dụ <code>Đáp án: Đ S Đ Đ</code>.
                            </li>
                            <li>Tùy chọn ghi thêm <code>Lời giải: …</code> (hoặc <code>Giải thích: …</code>) ngay sau dòng đáp án.</li>
                            <li>
                                Tùy chọn ghi <code>Mức độ: Biết</code>, <code>Hiểu</code> hoặc <code>Vận dụng</code> (hay <code>NB</code>,
                                {' '}<code>TH</code>, <code>VD</code>) sau dòng đáp án; câu không ghi lấy mức độ chung của cả lô ở trên.
                            </li>
                            <li>
                                Câu <b>trả lời ngắn</b>: không ghi lựa chọn, ghi đáp án sau <code>Đáp án:</code>; nhiều đáp án
                                cách nhau bằng <code>|</code>, ví dụ <code>Đáp án: Hà Nội | Ha Noi</code>.
                            </li>
                            <li>Muốn in đậm vài từ thì đặt giữa hai dấu <code>**</code>, ví dụ <code>**không**</code>.</li>
                            <li>Tên biến, lệnh trong câu đặt giữa hai dấu <code>`</code>, ví dụ <code>`top = None`</code>.</li>
                            <li>
                                Đoạn code đặt giữa hai dòng <code>```</code> để giữ nguyên thụt dòng và dòng trống; dùng được
                                {' '}trong nội dung câu hỏi và lời giải.
                            </li>
                            <li>Câu cần hình: ở phần xem trước, bấm <b>Thêm hình cho câu</b> rồi dán (Ctrl+V), kéo thả ảnh vào, hoặc chọn file.</li>
                            <li>
                                <b>Đáp án là hình</b>: ghi chữ cái rồi để trống, ví dụ <code>A.</code>, sau đó bấm <b>Thêm hình</b>
                                {' '}cạnh đáp án đó ở phần xem trước. Đáp án có cả chữ và hình thì bấm biểu tượng hình sau chữ.
                            </li>
                            <li>{limitText}</li>
                        </ul>
                    </details>
                </div>

                <section className={styles.previewColumn} aria-labelledby="bulk-preview-title" aria-live="polite">
                    <h3 id="bulk-preview-title" className={styles.previewTitle}>
                        {parsed.length === 0
                            ? 'Xem trước'
                            : `Đọc được ${parsed.length} câu${invalidCount > 0 ? `, ${invalidCount} câu có lỗi` : ''}`}
                    </h3>
                    {tooMany && (
                        <Alert role="alert" type="error" showIcon title={tooManyText} />
                    )}
                    {bankCount + batchCount > 0 && (
                        <Alert
                            type="warning"
                            showIcon
                            title={[
                                bankCount > 0 ? `${bankCount} câu đã có trong ngân hàng` : '',
                                batchCount > 0 ? `${batchCount} câu bị lặp lại trong đoạn dán` : '',
                            ].filter((part) => part !== '').join(', ') + '.'}
                            description={(
                                <div className={styles.duplicateSummary}>
                                    <div>
                                        Câu trùng (bấm để xem):{' '}
                                        {duplicateIndexes.map((index) => (
                                            <button
                                                key={index}
                                                type="button"
                                                className={styles.jump}
                                                onClick={() => jumpTo(index)}
                                            >
                                                Câu {index + 1} (dòng {parsed[index]!.line})
                                            </button>
                                        ))}
                                    </div>
                                    <Checkbox checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)}>
                                        {forExam
                                            ? 'Không tạo bản sao: câu đã có thì thêm câu có sẵn vào đề'
                                            : 'Bỏ qua các câu trùng, không tạo bản sao'}
                                    </Checkbox>
                                </div>
                            )}
                        />
                    )}
                    {parsed.length === 0 ? (
                        <p className={styles.muted}>Dán text vào ô bên trái, các câu đọc được sẽ hiện ở đây để kiểm tra trước khi lưu.</p>
                    ) : (
                        <ol className={styles.preview}>
                            {parsed.map((q, index) => {
                                const mark = marks[index];
                                const errors = errorsOf[index]!;
                                const canAddImage = q.content !== '' && toCreate.includes(index);
                                const optionImage = (option: number) => canAddImage && option < MAX_OPTIONS && (
                                    <ImageCell
                                        compact
                                        iconOnly={q.options[option] !== ''}
                                        label={`${q.type === 'TRUE_FALSE'
                                            ? `ý ${STATEMENT_LABELS[option] ?? option + 1}`
                                            : `lựa chọn ${LETTERS[option]}`} của câu ${index + 1}`}
                                        image={imagesAt(index).options[option] ?? null}
                                        onChange={(image) => setOptionImage(index, option, image)}
                                    />
                                );
                                return (
                                    <li
                                        key={`${q.line}-${index}`}
                                        id={`bulk-item-${index}`}
                                        className={[
                                            errors.length > 0 ? styles.itemError : mark !== null ? styles.itemDuplicate : styles.item,
                                            focused === index ? styles.itemFocused : '',
                                        ].join(' ')}
                                    >
                                        <div className={styles.itemHead}>
                                            <span className={styles.number}>{index + 1}</span>
                                            <span className={styles.content}>{q.content === '' ? '(không có nội dung)' : <MathText text={q.content} />}</span>
                                            {errors.length === 0 && <LevelBadge own={q.difficulty} batch={difficulty} />}
                                            <span className={styles.lineRef}>dòng {q.line}</span>
                                        </div>
                                        {q.type === 'SHORT_ANSWER' && q.acceptedAnswers.length > 0 && (
                                            <AcceptedAnswers answers={q.acceptedAnswers} />
                                        )}
                                        {q.type === 'TRUE_FALSE' && (
                                            <TrueFalseStatements statements={q.options} flags={q.correctFlags ?? []} extra={optionImage} />
                                        )}
                                        {q.type !== 'TRUE_FALSE' && q.options.length > 0 && (
                                            <div className={styles.options}>
                                                {q.options.map((option, i) => (
                                                    <span key={i} className={isCorrectOption(q, i) ? styles.correct : styles.option}>
                                                        {LETTERS[i] ?? i + 1}. <MathText text={option} />
                                                        {isCorrectOption(q, i) && <span className={styles.srOnly}> (đáp án đúng)</span>}
                                                        {optionImage(i)}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                        {q.explanation !== null && <ExplanationBox text={q.explanation} compact />}
                                        {canAddImage && (
                                            <ImageCell
                                                label={`câu ${index + 1}`}
                                                image={imagesAt(index).question}
                                                onChange={(image) => changeImages(index, (current) => ({ ...current, question: image }))}
                                            />
                                        )}
                                        {mark?.kind === 'bank' && (
                                            <div className={styles.duplicate}>
                                                Đã có trong ngân hàng.{' '}
                                                {skipDuplicates ? (forExam ? 'Dùng câu có sẵn.' : 'Sẽ bỏ qua.') : 'Vẫn tạo thêm một câu.'}
                                            </div>
                                        )}
                                        {mark?.kind === 'batch' && (
                                            <div className={styles.duplicate}>
                                                Trùng với câu {mark.firstIndex + 1} ở trên.{' '}
                                                {skipDuplicates ? 'Sẽ bỏ qua.' : 'Vẫn tạo thêm một câu.'}
                                            </div>
                                        )}
                                        {errors.length > 0 && (
                                            <ul className={styles.errors}>
                                                {errors.map((error) => <li key={error}>{error}</li>)}
                                            </ul>
                                        )}
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                </section>
            </div>
            {save.error !== null && <Alert role="alert" className={styles.saveError} type="error" showIcon title={save.error.message} />}
            </div>
        </Modal>
    );
}

/** Khóa gắn hình của từng câu: nội dung kèm lần thứ mấy nội dung đó xuất hiện trong đoạn dán. */
function contentKeys(parsed: ParsedQuestion[]): string[] {
    const seen = new Map<string, number>();
    return parsed.map(({ content }) => {
        const nth = (seen.get(content) ?? 0) + 1;
        seen.set(content, nth);
        return `${nth}:${content}`;
    });
}

/** Mức độ câu sẽ được lưu: ghi riêng ở câu, hoặc lấy mức độ chung của cả lô (chữ nhạt hơn). */
function LevelBadge({ own, batch }: { own: Difficulty | null; batch: Difficulty | null }) {
    const level = own ?? batch;
    if (level === null) {
        return null;
    }
    return (
        <span
            className={own !== null ? styles.level : styles.levelInherited}
            title={own !== null ? 'Mức độ ghi ở câu' : 'Mức độ chung của cả lô'}
        >
            {DIFFICULTY_LABELS[level]}
        </span>
    );
}
