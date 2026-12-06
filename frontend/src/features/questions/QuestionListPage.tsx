import { useEffect, useState } from 'react';
import { App, Button, Flex, Input, Pagination, Skeleton, Tooltip, Typography } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined, ProfileOutlined, SearchOutlined, UploadOutlined } from '@ant-design/icons';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EmptyState } from '../../shared/EmptyState';
import { ApiError } from '../../shared/http';
import { MathText } from '../../shared/math/MathText';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { QuestionImage } from '../../shared/QuestionImage';
import { useDebouncedValue } from '../../shared/useDebouncedValue';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { deleteQuestion, listQuestions, PAGE_SIZE, type Question } from './api';
import { BulkImportDialog } from './BulkImportDialog';
import { QuestionFormDialog } from './QuestionFormDialog';
import { QuestionOptions } from './QuestionOptions';
import styles from './QuestionListPage.module.css';

/** Chưa mở hộp thoại; `'new'` là thêm câu mới; còn lại là câu đang sửa. */
type Editing = Question | 'new' | null;

export function QuestionListPage() {
    useDocumentTitle('Ngân hàng câu hỏi');
    const { message, modal } = App.useApp();
    const queryClient = useQueryClient();
    const [keyword, setKeyword] = useState('');
    const [page, setPage] = useState(0);
    const [editing, setEditing] = useState<Editing>(null);
    const [importing, setImporting] = useState(false);
    /** Lỗi xóa của từng câu, hiện ngay dưới câu đó. */
    const [deleteErrors, setDeleteErrors] = useState<Record<number, string>>({});
    const search = useDebouncedValue(keyword.trim(), 300);

    const questions = useQuery({
        queryKey: ['questions', page, search],
        queryFn: () => listQuestions(page, search),
        placeholderData: keepPreviousData,
    });

    // Tìm từ khóa mới thì quay về trang đầu.
    useEffect(() => setPage(0), [search]);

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
                    ? (search === '' ? `${data.totalElements} câu hỏi trong kho` : `${data.totalElements} câu khớp "${search}"`)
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
            </div>

            {questions.isError && <QueryError error={questions.error} onRetry={() => void questions.refetch()} />}

            {questions.isPending && <Skeleton active paragraph={{ rows: 6 }} />}

            {data !== undefined && data.content.length === 0 && (
                <div className={styles.empty}>
                    {search === '' ? (
                        <EmptyState
                            icon={<ProfileOutlined />}
                            title="Ngân hàng chưa có câu hỏi nào"
                            description="Thêm từng câu, hoặc dán cả một đề soạn sẵn để nhập nhiều câu cùng lúc."
                            actions={(
                                <>
                                    <Button icon={<UploadOutlined />} onClick={() => setImporting(true)}>Nhập nhiều câu</Button>
                                    <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing('new')}>Thêm câu hỏi</Button>
                                </>
                            )}
                        />
                    ) : (
                        <EmptyState
                            compact
                            icon={<SearchOutlined />}
                            title={`Không có câu nào khớp "${search}".`}
                        />
                    )}
                </div>
            )}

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
                                    <div className={styles.body}>
                                        <div className={styles.content}><MathText text={question.content} /></div>
                                        <QuestionImage url={question.imageUrl} thumbnail />
                                        <QuestionOptions question={question} />
                                        {deleteErrors[question.id] !== undefined && (
                                            <div role="alert" className={styles.error}>{deleteErrors[question.id]}</div>
                                        )}
                                    </div>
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
