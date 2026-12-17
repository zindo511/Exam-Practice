import { useEffect, useState } from 'react';
import { App, Button, Checkbox, Flex, Input, Pagination, Segmented, Skeleton, Tooltip, Typography } from 'antd';
import { DeleteOutlined, EditOutlined, FilterOutlined, PlusOutlined, SearchOutlined, UploadOutlined } from '@ant-design/icons';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EmptyState } from '../../shared/EmptyState';
import { ExplanationBox } from '../../shared/ExplanationBox';
import { ApiError } from '../../shared/http';
import { MathText } from '../../shared/math/MathText';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { QuestionImage } from '../../shared/QuestionImage';
import { useCreateFromUrl } from '../../shared/useCreateFromUrl';
import { useDebouncedValue } from '../../shared/useDebouncedValue';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { GettingStarted } from '../onboarding/GettingStarted';
import { deleteQuestion, listQuestions, PAGE_SIZE, QUESTION_TYPE_LABELS, type Question, type QuestionType } from './api';
import { BulkImportDialog } from './BulkImportDialog';
import { QuestionFormDialog } from './QuestionFormDialog';
import { QuestionOptions } from './QuestionOptions';
import styles from './QuestionListPage.module.css';

/** Chưa mở hộp thoại; `'new'` là thêm câu mới; còn lại là câu đang sửa. */
type Editing = Question | 'new' | null;

type TypeFilter = QuestionType | 'ALL';

const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
    { value: 'ALL', label: 'Mọi loại' },
    { value: 'SINGLE_CHOICE', label: QUESTION_TYPE_LABELS.SINGLE_CHOICE },
    { value: 'MULTIPLE_CHOICE', label: QUESTION_TYPE_LABELS.MULTIPLE_CHOICE },
    { value: 'TRUE_FALSE', label: QUESTION_TYPE_LABELS.TRUE_FALSE },
    { value: 'SHORT_ANSWER', label: QUESTION_TYPE_LABELS.SHORT_ANSWER },
];

export function QuestionListPage() {
    useDocumentTitle('Ngân hàng câu hỏi');
    const { message, modal } = App.useApp();
    const queryClient = useQueryClient();
    const [keyword, setKeyword] = useState('');
    const [type, setType] = useState<TypeFilter>('ALL');
    const [unused, setUnused] = useState(false);
    const [page, setPage] = useState(0);
    const [editing, setEditing] = useState<Editing>(null);
    const [importing, setImporting] = useState(false);
    /** Lỗi xóa của từng câu, hiện ngay dưới câu đó. */
    const [deleteErrors, setDeleteErrors] = useState<Record<number, string>>({});
    const search = useDebouncedValue(keyword.trim(), 300);
    const filtered = search !== '' || type !== 'ALL' || unused;
    useCreateFromUrl(true, () => setEditing('new'));

    const questions = useQuery({
        queryKey: ['questions', page, search, type, unused],
        queryFn: () => listQuestions(page, search, { type: type === 'ALL' ? null : type, unused }),
        placeholderData: keepPreviousData,
    });

    // Tìm từ khóa mới hoặc đổi bộ lọc thì quay về trang đầu.
    useEffect(() => setPage(0), [search, type, unused]);

    // Xóa câu cuối cùng của trang cuối thì lùi về trang trước.
    const data = questions.data;
    useEffect(() => {
        if (data !== undefined && data.content.length === 0 && data.page > 0) {
            setPage(data.page - 1);
        }
    }, [data]);

    const remove = useMutation({
        mutationFn: (question: Question) => deleteQuestion(question.id),
        onSuccess: () => {
            message.success('Đã xóa câu hỏi');
            void queryClient.invalidateQueries({ queryKey: ['questions'] });
        },
        onError: (error, question) => {
            const text = error instanceof ApiError ? error.message : 'Không xóa được câu hỏi';
            setDeleteErrors((errors) => ({ ...errors, [question.id]: text }));
        },
    });

    function confirmDelete(question: Question): void {
        setDeleteErrors(({ [question.id]: _, ...rest }) => rest);
        modal.confirm({
            title: 'Xóa câu hỏi này?',
            content: <MathText text={question.content} />,
            okText: 'Xóa',
            okButtonProps: { danger: true },
            cancelText: 'Hủy',
            onOk: () => remove.mutateAsync(question).catch(() => undefined),
        });
    }

    function onSaved(): void {
        message.success('Đã lưu câu hỏi');
        setEditing(null);
        void queryClient.invalidateQueries({ queryKey: ['questions'] });
    }

    return (
        <Flex vertical gap={20}>
            <PageHeader
                title="Ngân hàng câu hỏi"
                subtitle={data !== undefined
                    ? (filtered ? `${data.totalElements} câu khớp bộ lọc` : `${data.totalElements} câu hỏi trong kho`)
                    : undefined}
                extra={(
                    <>
                        <Button icon={<UploadOutlined />} onClick={() => setImporting(true)}>Nhập nhiều câu</Button>
                        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing('new')}>Thêm câu hỏi</Button>
                    </>
                )}
            />

            <div className={styles.toolbar}>
                <Input
                    id="question-search"
                    allowClear
                    className={styles.searchInput}
                    aria-label="Tìm theo nội dung"
                    prefix={<SearchOutlined aria-hidden="true" className={styles.searchIcon} />}
                    placeholder="Tìm câu hỏi theo nội dung (VD: hình lập phương)..."
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                />
                <div className={styles.filterGroup}>
                    <Segmented<TypeFilter>
                        aria-label="Lọc theo loại câu"
                        options={TYPE_FILTERS}
                        value={type}
                        onChange={setType}
                    />
                    <Checkbox checked={unused} onChange={(e) => setUnused(e.target.checked)}>
                        Chưa dùng trong đề nào
                    </Checkbox>
                </div>
            </div>

            {questions.isError && <QueryError error={questions.error} onRetry={() => void questions.refetch()} />}

            {questions.isPending && <Skeleton active paragraph={{ rows: 6 }} />}

            {data !== undefined && data.content.length === 0 && (filtered ? (
                <div className={styles.empty}>
                    <EmptyState
                        compact
                        icon={search === '' ? <FilterOutlined /> : <SearchOutlined />}
                        title={search === '' ? 'Không có câu nào khớp bộ lọc.' : `Không có câu nào khớp "${search}".`}
                    />
                </div>
            ) : <GettingStarted />)}

            {data !== undefined && data.content.length > 0 && (
                <>
                    <ul className={styles.list}>
                        {data.content.map((question, index) => {
                            const snippet = question.content.trim().slice(0, 50);
                            const deleteLabel = snippet !== ''
                                ? `Xóa câu hỏi ${page * PAGE_SIZE + index + 1}: ${snippet}`
                                : `Xóa câu hỏi ${page * PAGE_SIZE + index + 1}`;
                            return (
                                <li key={question.id} className={styles.item}>
                                    <div className={styles.itemTop}>
                                        <span className={styles.typeBadge}>
                                            {QUESTION_TYPE_LABELS[question.type]}
                                        </span>
                                        <div className={styles.rowActions}>
                                            <Button
                                                type="text"
                                                size="small"
                                                icon={<EditOutlined />}
                                                className={styles.editButton}
                                                onClick={() => setEditing(question)}
                                            >
                                                Sửa
                                            </Button>
                                            <Tooltip title="Xóa câu hỏi">
                                                <Button
                                                    type="text"
                                                    size="small"
                                                    danger
                                                    icon={<DeleteOutlined />}
                                                    aria-label={deleteLabel}
                                                    onClick={() => confirmDelete(question)}
                                                />
                                            </Tooltip>
                                        </div>
                                    </div>
                                    <div className={styles.body}>
                                        <div className={styles.content}><MathText text={question.content} /></div>
                                        <QuestionImage url={question.imageUrl} thumbnail />
                                        <QuestionOptions question={question} />
                                        {question.explanation !== null && (
                                            <ExplanationBox text={question.explanation} compact />
                                        )}
                                        {deleteErrors[question.id] !== undefined && (
                                            <div role="alert" className={styles.error}>{deleteErrors[question.id]}</div>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                    <Flex wrap justify="space-between" align="center" gap={12}>
                        <Typography.Text type="secondary">{data.totalElements} câu hỏi</Typography.Text>
                        <Pagination
                            current={data.page + 1}
                            pageSize={PAGE_SIZE}
                            total={data.totalElements}
                            showSizeChanger={false}
                            hideOnSinglePage
                            onChange={(next) => setPage(next - 1)}
                        />
                    </Flex>
                </>
            )}

            {importing && (
                <BulkImportDialog
                    onClose={() => setImporting(false)}
                    onSaved={(saved) => {
                        message.success(`Đã lưu ${saved.length} câu hỏi`);
                        setImporting(false);
                        void queryClient.invalidateQueries({ queryKey: ['questions'] });
                    }}
                />
            )}

            {editing !== null && (
                <QuestionFormDialog
                    question={editing === 'new' ? null : editing}
                    onClose={() => setEditing(null)}
                    onSaved={onSaved}
                />
            )}
        </Flex>
    );
}
