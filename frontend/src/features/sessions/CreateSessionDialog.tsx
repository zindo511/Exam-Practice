import { useState } from 'react';
import { Alert, Form, Input, InputNumber, Modal, Radio, Select, TreeSelect } from 'antd';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ApiError } from '../../shared/http';
import { useDebouncedValue } from '../../shared/useDebouncedValue';
import { listExams } from '../exams/api';
import { folderOptions, FOLDERS_KEY, listFolders, pathLabel } from '../exams/folders';
import { createSession, type ResultVisibility, type Session } from './api';
import { fromLocalInput, PROCTORED_OPTIONS, suggestedStart, toLocalInput, VISIBILITY_OPTIONS } from './format';
import { MaxAttemptsInput } from './MaxAttemptsInput';
import styles from './Sessions.module.css';

type Props = {
    onClose: () => void;
    onCreated: (session: Session) => void;
};

/** Số đề tối đa hiện trong một thư mục; nhiều hơn thì gõ tên để tìm. */
const EXAMS_PER_FOLDER = 50;

type Values = {
    folderId?: number;
    examId: number;
    startAt: string;
    endAt: string;
    maxScore: number;
    maxAttempts: number;
    resultVisibility: ResultVisibility;
    proctored: boolean;
};

function initialValues(): Partial<Values> {
    const start = suggestedStart(new Date());
    return {
        startAt: toLocalInput(start),
        endAt: toLocalInput(new Date(start.getTime() + 60 * 60_000)),
        maxScore: 10,
        maxAttempts: 1,
        resultVisibility: 'SCORE',
        proctored: true,
    };
}

/** Tên kỳ thi lấy theo tên đề; mã tham gia do hệ thống sinh. */
export function CreateSessionDialog({ onClose, onCreated }: Props) {
    const [form] = Form.useForm<Values>();
    const [keyword, setKeyword] = useState('');
    const search = useDebouncedValue(keyword.trim(), 300);
    const folderId = Form.useWatch('folderId', form);

    const folders = useQuery({ queryKey: FOLDERS_KEY, queryFn: listFolders });

    // Chọn thư mục thì hiện đề trong thư mục đó; gõ tên thì tìm trong mọi thư mục (ADR-0028).
    const exams = useQuery({
        queryKey: ['exams', search === '' ? folderId ?? null : null, 0, search, EXAMS_PER_FOLDER],
        queryFn: () => listExams(0, search, folderId, EXAMS_PER_FOLDER),
        enabled: search !== '' || folderId !== undefined,
    });

    const create = useMutation({
        mutationFn: (values: Values) => createSession({
            examId: values.examId,
            startAt: fromLocalInput(values.startAt)!,
            endAt: fromLocalInput(values.endAt)!,
            maxScore: values.maxScore,
            maxAttempts: values.maxAttempts,
            resultVisibility: values.resultVisibility,
            proctored: values.proctored,
        }),
        onSuccess: onCreated,
    });

    const error = create.error;
    const errorText = error instanceof ApiError && error.errors.length > 0
        ? error.errors.map((e) => e.message).join('. ')
        : error?.message;

    return (
        <Modal
            open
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
                initialValues={initialValues()}
                onFinish={(values) => create.mutate(values)}
            >
                <Form.Item name="folderId" label="Thư mục">
                    <TreeSelect
                        placeholder="Chọn thư mục chứa đề"
                        allowClear
                        treeDefaultExpandAll
                        treeData={folderOptions(folders.data ?? [])}
                        showSearch
                        treeNodeFilterProp="title"
                        loading={folders.isPending}
                        onChange={() => {
                            form.setFieldValue('examId', undefined);
                            setKeyword('');
                        }}
                    />
                </Form.Item>
                <Form.Item
                    name="examId"
                    label="Đề"
                    rules={[{ required: true, message: 'Chọn đề' }]}
                    extra={exams.data !== undefined && search === '' && exams.data.totalElements > EXAMS_PER_FOLDER
                        ? `Thư mục có ${exams.data.totalElements} đề, đang hiện ${EXAMS_PER_FOLDER} đề mới nhất. Gõ tên để tìm đề khác.`
                        : undefined}
                >
                    <Select
                        showSearch={{ filterOption: false, onSearch: setKeyword }}
                        placeholder={folderId === undefined
                            ? 'Chọn thư mục ở trên, hoặc gõ tên để tìm trong mọi thư mục'
                            : 'Chọn đề, hoặc gõ tên để tìm trong mọi thư mục'}
                        loading={exams.isFetching}
                        notFoundContent={exams.isFetching
                            ? 'Đang tải…'
                            : search === '' && folderId === undefined
                                ? 'Chọn thư mục để xem đề'
                                : 'Không có đề nào'}
                        options={(search !== '' || folderId !== undefined ? exams.data?.content : [])?.map((exam) => {
                            // Đề tìm được ở thư mục khác thì ghi kèm đường dẫn.
                            const folder = exam.folderId === folderId ? '' : pathLabel(folders.data ?? [], exam.folderId);
                            const detail = exam.questionCount === 0
                                ? '(chưa có câu)'
                                : `· ${exam.questionCount} câu · ${exam.durationMinutes} phút`;
                            return {
                                value: exam.id,
                                disabled: exam.questionCount === 0,
                                label: `${exam.title} ${detail}${folder === '' ? '' : ` · ${folder}`}`,
                            };
                        })}
                    />
                </Form.Item>
                <div className={styles.timeFields}>
                    <Form.Item
                        name="startAt"
                        label="Giờ mở"
                        rules={[{ required: true, message: 'Chọn giờ mở' }]}
                    >
                        <Input type="datetime-local" />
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
                        <Input type="datetime-local" />
                    </Form.Item>
                </div>
                <Form.Item
                    name="maxScore"
                    label="Thang điểm"
                    extra="Không đổi được sau khi tạo."
                    rules={[{ required: true, message: 'Nhập thang điểm' }]}
                >
                    <InputNumber min={1} max={100} precision={0} />
                </Form.Item>
                <Form.Item
                    name="maxAttempts"
                    label="Số lần làm bài"
                    extra="Làm nhiều lần để luyện tập; điểm tính là lần cao nhất. Đổi được bất cứ lúc nào."
                >
                    <MaxAttemptsInput />
                </Form.Item>
                <Form.Item
                    name="resultVisibility"
                    label="Học sinh được xem sau khi thi"
                    extra="Đổi được bất cứ lúc nào, ví dụ công bố điểm sau khi thi."
                >
                    <Radio.Group vertical options={VISIBILITY_OPTIONS} />
                </Form.Item>
                <Form.Item
                    name="proctored"
                    label="Giám sát"
                    extra="Đổi được bất cứ lúc nào, kể cả khi học sinh đang làm bài."
                >
                    <Radio.Group vertical options={PROCTORED_OPTIONS} />
                </Form.Item>
                {errorText !== undefined && <Alert type="error" showIcon title={errorText} />}
            </Form>
        </Modal>
    );
}
