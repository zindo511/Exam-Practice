import { useState, type ReactNode } from 'react';
import { Alert, Button, Checkbox, Form, InputNumber, Modal, Select } from 'antd';
import {
    ClockCircleOutlined,
    EyeOutlined,
    FileTextOutlined,
    InfoCircleOutlined,
    SafetyOutlined,
    SwapOutlined,
    TeamOutlined,
    TrophyOutlined,
    WarningOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { DateTimeInput } from '../../shared/DateTimeInput';
import { ApiError } from '../../shared/http';
import { useDebouncedValue } from '../../shared/useDebouncedValue';
import { ClassroomSelect } from '../classrooms/ClassroomSelect';
import { listExams, type Exam } from '../exams/api';
import { FolderTreeSelect } from '../exams/FolderTreeSelect';
import { folderOptions, FOLDERS_KEY, listFolders, pathLabel } from '../exams/folders';
import { createSession, type AccessMode, type ResultVisibility, type Session } from './api';
import { ChoiceCards, type Choice } from './ChoiceCards';
import { fromLocalInput, suggestedStart, toLocalInput } from './format';
import { MaxAttemptsInput } from './MaxAttemptsInput';
import { timingNote } from './sessionTiming';
import styles from './CreateSessionDialog.module.css';

type Props = {
    /** Mở từ trang của một lớp thì chọn sẵn "Giao cho lớp" với lớp đó. */
    classroomId?: number;
    onClose: () => void;
    onCreated: (session: Session) => void;
};

/** Số đề tối đa hiện trong một thư mục; nhiều hơn thì gõ tên để tìm. */
const EXAMS_PER_FOLDER = 50;

const VISIBILITY_CHOICES: Choice<ResultVisibility>[] = [
    { value: 'HIDDEN', title: 'Ẩn điểm', description: 'Học sinh chỉ biết đã nộp bài.' },
    { value: 'SCORE', title: 'Xem điểm', description: 'Thấy điểm ngay khi nộp bài.' },
    {
        value: 'SCORE_AND_ANSWERS',
        title: 'Điểm và đáp án',
        description: 'Thấy điểm khi nộp, xem đáp án sau khi kỳ thi kết thúc.',
    },
];

const ACCESS_CHOICES: Choice<AccessMode>[] = [
    { value: 'CODE', title: 'Ai có mã', description: 'Gửi mã hoặc link; học sinh nào có mã cũng vào được.' },
    { value: 'CLASS', title: 'Giao cho lớp', description: 'Chỉ học sinh trong lớp; vào thẳng, không cần mã.' },
];

const PROCTORED_CHOICES: Choice<boolean>[] = [
    { value: true, title: 'Có giám sát', description: 'Làm bài toàn màn hình; rời trang, thoát toàn màn hình bị ghi lại.' },
    { value: false, title: 'Không giám sát', description: 'Học sinh làm bài tự do, phù hợp khi luyện tập.' },
];

type Values = {
    folderId?: number;
    examId: number;
    startAt: string;
    endAt: string;
    maxScore: number;
    maxAttempts: number;
    shuffleQuestions: boolean;
    shuffleOptions: boolean;
    resultVisibility: ResultVisibility;
    proctored: boolean;
    accessMode: AccessMode;
    classroomIds?: number[];
};

function initialValues(classroomId: number | undefined): Partial<Values> {
    const start = suggestedStart(new Date());
    return {
        startAt: toLocalInput(start),
        endAt: toLocalInput(new Date(start.getTime() + 60 * 60_000)),
        maxScore: 10,
        maxAttempts: 1,
        shuffleQuestions: false,
        shuffleOptions: false,
        resultVisibility: 'SCORE',
        proctored: true,
        accessMode: classroomId === undefined ? 'CODE' : 'CLASS',
        classroomIds: classroomId === undefined ? [] : [classroomId],
    };
}

function toDate(value: string | undefined): Date | null {
    const iso = value === undefined ? null : fromLocalInput(value);
    return iso === null ? null : new Date(iso);
}

type SectionProps = { icon: ReactNode; title: string; hint?: string; children: ReactNode };

function Section({ icon, title, hint, children }: SectionProps) {
    return (
        <section className={styles.section}>
            <div className={styles.sectionHeader}>
                <h3 className={styles.sectionTitle}>
                    <span aria-hidden="true" className={styles.sectionIcon}>{icon}</span>
                    {title}
                </h3>
                {hint !== undefined && <span className={styles.sectionHint}>{hint}</span>}
            </div>
            {children}
        </section>
    );
}

/**
 * Tạo kỳ thi theo từng phần: đề, ai được thi, thời gian, chấm điểm, đảo đề, sau khi thi và giám sát. Tên kỳ thi lấy theo tên đề; mã
 * tham gia do hệ thống sinh.
 */
export function CreateSessionDialog({ classroomId, onClose, onCreated }: Props) {
    const navigate = useNavigate();
    const [form] = Form.useForm<Values>();
    const [keyword, setKeyword] = useState('');
    // Giữ đề đã chọn riêng: tìm tên khác thì đề đó có thể không còn trong danh sách, nhưng thẻ tóm tắt vẫn cần.
    const [picked, setPicked] = useState<Exam | null>(null);
    const search = useDebouncedValue(keyword.trim(), 300);
    const folderId = Form.useWatch('folderId', form);
    const startAt = Form.useWatch('startAt', form);
    const endAt = Form.useWatch('endAt', form);
    const accessMode = Form.useWatch('accessMode', form);

    const folders = useQuery({ queryKey: FOLDERS_KEY, queryFn: listFolders });
    const folderList = folders.data ?? [];

    const allExams = useQuery({
        queryKey: ['exams', 'any', 0, '', 1],
        queryFn: () => listExams(0, '', undefined, 1),
    });
    const noExamsAnywhere = allExams.isSuccess && allExams.data.totalElements === 0;

    // Chọn thư mục thì hiện đề trong thư mục đó; gõ tên thì tìm trong mọi thư mục (ADR-0028).
    const listing = search !== '' || folderId !== undefined;
    const exams = useQuery({
        queryKey: ['exams', search === '' ? folderId ?? null : null, 0, search, EXAMS_PER_FOLDER],
        queryFn: () => listExams(0, search, folderId, EXAMS_PER_FOLDER),
        enabled: listing,
    });
    const examList = listing ? exams.data?.content ?? [] : [];

    const create = useMutation({
        mutationFn: (values: Values) => createSession({
            examId: values.examId,
            startAt: fromLocalInput(values.startAt)!,
            endAt: fromLocalInput(values.endAt)!,
            maxScore: values.maxScore,
            maxAttempts: values.maxAttempts,
            shuffleQuestions: values.shuffleQuestions,
            shuffleOptions: values.shuffleOptions,
            resultVisibility: values.resultVisibility,
            proctored: values.proctored,
            accessMode: values.accessMode,
            // Chọn lớp rồi đổi lại "Ai có mã" thì ô lớp đã ẩn, không gửi các lớp đó.
            classroomIds: values.accessMode === 'CLASS' ? values.classroomIds ?? [] : [],
        }),
        onSuccess: onCreated,
    });

    const error = create.error;
    const errorText = error instanceof ApiError && error.errors.length > 0
        ? error.errors.map((e) => e.message).join('. ')
        : error?.message;

    const timing = timingNote(toDate(startAt), toDate(endAt), picked?.durationMinutes ?? null);
    const tooMany = listing && search === '' && exams.data !== undefined
        && exams.data.totalElements > EXAMS_PER_FOLDER;

    return (
        <Modal
            open
            width={720}
            title="Tạo kỳ thi"
            okText="Tạo kỳ thi"
            cancelText="Hủy"
            confirmLoading={create.isPending}
            onOk={() => form.submit()}
            onCancel={onClose}
            mask={{ closable: false }}
        >
            <Form<Values>
                form={form}
                layout="vertical"
                requiredMark={false}
                initialValues={initialValues(classroomId)}
                onFinish={(values) => create.mutate(values)}
                className={styles.body}
            >
                <Section icon={<FileTextOutlined />} title="Đề thi" hint="Tên kỳ thi lấy theo tên đề">
                    <div className={styles.examRow}>
                        <Form.Item name="folderId" label="Thư mục">
                            <FolderTreeSelect
                                placeholder="Chọn thư mục"
                                allowClear
                                treeDefaultExpandAll
                                treeData={folderOptions(folderList)}
                                showSearch
                                treeNodeFilterProp="title"
                                loading={folders.isPending}
                                onChange={() => {
                                    form.setFieldValue('examId', undefined);
                                    setPicked(null);
                                    setKeyword('');
                                }}
                            />
                        </Form.Item>
                        <Form.Item
                            name="examId"
                            label="Đề"
                            rules={[{ required: true, message: 'Chọn đề' }]}
                            extra={tooMany
                                ? `Thư mục có ${exams.data!.totalElements} đề, đang hiện ${EXAMS_PER_FOLDER} đề mới nhất. Gõ tên để tìm đề khác.`
                                : undefined}
                        >
                            <Select
                                showSearch={{ filterOption: false, onSearch: setKeyword }}
                                placeholder={folderId === undefined ? 'Chọn thư mục, hoặc gõ tên đề' : 'Chọn đề, hoặc gõ tên'}
                                loading={exams.isFetching}
                                notFoundContent={exams.isFetching
                                    ? 'Đang tải…'
                                    : listing ? (
                                        <div className={styles.selectEmpty}>
                                            <span>{noExamsAnywhere ? 'Bạn chưa có đề thi nào.' : 'Không có đề nào phù hợp.'}</span>
                                            <Link to="/teacher/exams" onClick={onClose}>Đi tới trang Đề thi</Link>
                                        </div>
                                    ) : 'Chọn thư mục để xem đề'}
                                optionLabelProp="title"
                                options={examList.map((exam) => {
                                    // Đề tìm được ở thư mục khác thì ghi kèm đường dẫn.
                                    const folder = exam.folderId === folderId ? '' : pathLabel(folderList, exam.folderId);
                                    const detail = exam.questionCount === 0
                                        ? 'chưa có câu'
                                        : `${exam.questionCount} câu · ${exam.durationMinutes} phút`;
                                    return {
                                        value: exam.id,
                                        title: exam.title,
                                        disabled: exam.questionCount === 0,
                                        label: `${exam.title} · ${detail}${folder === '' ? '' : ` · ${folder}`}`,
                                    };
                                })}
                                onChange={(id: number) => {
                                    setPicked(examList.find((exam) => exam.id === id) ?? null);
                                }}
                            />
                        </Form.Item>
                    </div>
                    {noExamsAnywhere && (
                        <Alert
                            type="info"
                            showIcon
                            className={styles.emptyExamsNotice}
                            title="Bạn chưa có đề thi nào"
                            description="Hãy tạo ít nhất một đề có câu hỏi trước khi mở kỳ thi."
                            action={(
                                <Button
                                    onClick={() => {
                                        onClose();
                                        void navigate('/teacher/exams');
                                    }}
                                >
                                    Đi tới Đề thi
                                </Button>
                            )}
                        />
                    )}
                    {picked !== null && (
                        <div className={styles.examCard}>
                            <span aria-hidden="true" className={styles.examIcon}><FileTextOutlined /></span>
                            <span className={styles.examText}>
                                <span className={styles.examTitle}>{picked.title}</span>
                                <span className={styles.examMeta}>
                                    {picked.questionCount} câu · {picked.durationMinutes} phút
                                    {' · '}{pathLabel(folderList, picked.folderId)}
                                </span>
                            </span>
                        </div>
                    )}
                </Section>

                <Section icon={<TeamOutlined />} title="Ai được thi" hint="Không đổi được sau khi tạo">
                    <Form.Item name="accessMode" label="Cách vào kỳ thi">
                        <ChoiceCards options={ACCESS_CHOICES} />
                    </Form.Item>
                    {accessMode === 'CLASS' && (
                        <Form.Item
                            name="classroomIds"
                            label="Lớp được giao"
                            extra="Thêm hoặc bỏ lớp được cho tới khi kỳ thi đóng."
                            rules={[{ required: true, type: 'array', min: 1, message: 'Chọn ít nhất một lớp' }]}
                        >
                            <ClassroomSelect />
                        </Form.Item>
                    )}
                </Section>

                <Section icon={<ClockCircleOutlined />} title="Thời gian">
                    <div className={styles.row}>
                        <Form.Item
                            name="startAt"
                            label="Giờ mở"
                            rules={[{ required: true, message: 'Chọn giờ mở' }]}
                        >
                            <DateTimeInput />
                        </Form.Item>
                        <Form.Item
                            name="endAt"
                            label="Giờ đóng"
                            dependencies={['startAt']}
                            rules={[
                                { required: true, message: 'Chọn giờ đóng' },
                                ({ getFieldValue }) => ({
                                    validator(_, value: string) {
                                        const end = fromLocalInput(value);
                                        const start = fromLocalInput(getFieldValue('startAt') as string);
                                        if (end === null) {
                                            return Promise.resolve();
                                        }
                                        if (new Date(end) <= new Date()) {
                                            return Promise.reject(new Error('Giờ đóng phải ở tương lai'));
                                        }
                                        if (start !== null && end <= start) {
                                            return Promise.reject(new Error('Giờ đóng phải sau giờ mở'));
                                        }
                                        return Promise.resolve();
                                    },
                                }),
                            ]}
                        >
                            <DateTimeInput />
                        </Form.Item>
                    </div>
                    {timing !== null && (
                        <p className={`${styles.timing} ${timing.warning ? styles.timingWarning : ''}`}>
                            {timing.warning
                                ? <WarningOutlined aria-hidden="true" />
                                : <InfoCircleOutlined aria-hidden="true" />}
                            <span>{timing.text}</span>
                        </p>
                    )}
                </Section>

                <Section icon={<TrophyOutlined />} title="Chấm điểm">
                    <div className={styles.row}>
                        <Form.Item
                            name="maxScore"
                            label="Thang điểm"
                            extra="Không đổi được sau khi tạo."
                            rules={[{ required: true, message: 'Nhập thang điểm' }]}
                        >
                            <InputNumber min={1} max={100} precision={0} className={styles.fullWidth} />
                        </Form.Item>
                        <Form.Item
                            name="maxAttempts"
                            label="Số lần làm bài"
                            extra="Làm nhiều lần thì điểm tính là lần cao nhất."
                        >
                            <MaxAttemptsInput />
                        </Form.Item>
                    </div>
                </Section>

                <Section icon={<SwapOutlined />} title="Đảo đề" hint="Mỗi lượt làm bài có thứ tự riêng">
                    <div className={styles.choices}>
                        <Form.Item name="shuffleQuestions" valuePropName="checked" className={styles.shuffleItem}>
                            <Checkbox className={styles.choice}>
                                <span className={styles.choiceTitle}>Đảo câu hỏi</span>
                                <span className={styles.choiceDescription}>
                                    Mỗi học sinh và mỗi lần làm bài nhận thứ tự câu hỏi khác nhau.
                                </span>
                            </Checkbox>
                        </Form.Item>
                        <Form.Item name="shuffleOptions" valuePropName="checked" className={styles.shuffleItem}>
                            <Checkbox className={styles.choice}>
                                <span className={styles.choiceTitle}>Đảo đáp án</span>
                                <span className={styles.choiceDescription}>
                                    Chỉ áp dụng cho câu trắc nghiệm; câu trả lời ngắn giữ nguyên.
                                </span>
                            </Checkbox>
                        </Form.Item>
                    </div>
                </Section>

                <Section icon={<EyeOutlined />} title="Sau khi nộp bài" hint="Đổi được bất cứ lúc nào">
                    <Form.Item name="resultVisibility" label="Học sinh được xem">
                        <ChoiceCards options={VISIBILITY_CHOICES} />
                    </Form.Item>
                </Section>

                <Section icon={<SafetyOutlined />} title="Giám sát" hint="Đổi được cả khi học sinh đang làm bài">
                    <Form.Item name="proctored" label="Chế độ làm bài">
                        <ChoiceCards options={PROCTORED_CHOICES} />
                    </Form.Item>
                </Section>

                {errorText !== undefined && <Alert role="alert" type="error" showIcon title={errorText} />}
            </Form>
        </Modal>
    );
}
