import { useEffect, useState } from 'react';
import { Alert, Button, Empty, Flex, Input, Pagination, Skeleton, Tag, Typography } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { MathText } from '../../shared/math/MathText';
import { useDebouncedValue } from '../../shared/useDebouncedValue';
import { listQuestions, PAGE_SIZE, type Question } from '../questions/api';
import { BulkImportDialog } from '../questions/BulkImportDialog';
import { QuestionFormDialog } from '../questions/QuestionFormDialog';
import styles from './ExamEditorPage.module.css';

type Props = {
    /** ID các câu đang có trong đề, để hiện "Đã thêm". */
    addedIds: Set<number>;
    /** Đề đã đủ số câu tối đa. */
    full: boolean;
    /** Số câu còn thêm được vào đề, để giới hạn lần nhập nhiều câu. */
    remaining: number;
    onAdd: (question: Question) => void;
    /** Thêm các câu vừa nhập vào cuối đề, theo đúng thứ tự. */
    onAddMany: (questions: Question[]) => void;
};

/**
 * Cột bên phải màn soạn đề: tìm câu trong ngân hàng để thêm vào đề, hoặc soạn câu mới ngay tại đây.
 * Câu mới được lưu vào ngân hàng rồi tự thêm vào cuối đề, nên không phải rời màn soạn đề.
 */
export function QuestionBankPanel({ addedIds, full, remaining, onAdd, onAddMany }: Props) {
    const [keyword, setKeyword] = useState('');
    const [page, setPage] = useState(0);
    const [creating, setCreating] = useState(false);
    const [importing, setImporting] = useState(false);
    const queryClient = useQueryClient();
    const search = useDebouncedValue(keyword.trim(), 300);

    const questions = useQuery({
        queryKey: ['questions', page, search],
        queryFn: () => listQuestions(page, search),
        placeholderData: keepPreviousData,
    });

    useEffect(() => setPage(0), [search]);

    const data = questions.data;

    return (
        <section className={styles.panel} aria-labelledby="bank-title">
            <Flex wrap justify="space-between" align="center" gap={8}>
                <Typography.Title level={2} id="bank-title" className={styles.panelTitle}>Thêm từ ngân hàng</Typography.Title>
                <Flex wrap gap={8}>
                    <Button disabled={full} onClick={() => setImporting(true)}>Nhập nhiều câu</Button>
                    <Button disabled={full} onClick={() => setCreating(true)}>Soạn câu mới</Button>
                </Flex>
            </Flex>
            <div className={styles.field}>
                <label htmlFor="bank-search" className={styles.label}>Tìm câu hỏi</label>
                <Input
                    id="bank-search"
                    allowClear
                    prefix={<SearchOutlined aria-hidden="true" />}
                    placeholder="Tìm theo nội dung"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                />
            </div>

            {full && <Alert type="warning" showIcon title="Đề đã đủ 100 câu, không thêm được nữa." />}
            {questions.isError && (
                <Alert
                    type="error"
                    showIcon
                    title={questions.error.message}
                    action={<Button onClick={() => void questions.refetch()}>Thử lại</Button>}
                />
            )}
            {questions.isPending && <Skeleton active />}

            {data !== undefined && data.content.length === 0 && (
                <Empty
                    description={
                        search === ''
                            ? 'Ngân hàng chưa có câu nào. Bấm "Soạn câu mới" để thêm.'
                            : 'Không tìm thấy câu hỏi nào.'
                    }
                />
            )}

            {data !== undefined && data.content.length > 0 && (
                <>
                    <ul className={styles.rows}>
                        {data.content.map((question) => {
                            const added = addedIds.has(question.id);
                            return (
                                <li key={question.id} className={styles.bankRow}>
                                    <span className={styles.bankContent}>
                                        <MathText text={question.content} />
                                        {question.imageUrl !== null && <Tag className={styles.imageTag}>Có hình</Tag>}
                                    </span>
                                    <Button
                                        disabled={added || full}
                                        aria-label={added ? `Đã thêm: ${question.content}` : `Thêm câu: ${question.content}`}
                                        onClick={() => onAdd(question)}
                                    >
                                        {added ? 'Đã thêm' : 'Thêm'}
                                    </Button>
                                </li>
                            );
                        })}
                    </ul>
                    <Flex justify="flex-end">
                        <Pagination
                            size="small"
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
                    examRemaining={remaining}
                    saveSuffix="và thêm vào đề"
                    onClose={() => setImporting(false)}
                    onSaved={(questions) => {
                        setImporting(false);
                        onAddMany(questions);
                        void queryClient.invalidateQueries({ queryKey: ['questions'] });
                    }}
                />
            )}

            {creating && (
                <QuestionFormDialog
                    question={null}
                    onClose={() => setCreating(false)}
                    onSaved={(question) => {
                        setCreating(false);
                        onAdd(question);
                        void queryClient.invalidateQueries({ queryKey: ['questions'] });
                    }}
                />
            )}
        </section>
    );
}
