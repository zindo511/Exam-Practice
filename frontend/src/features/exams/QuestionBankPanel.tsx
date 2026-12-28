import { useEffect, useState } from 'react';
import { Alert, Button, Flex, Input, Pagination, Skeleton, Tag } from 'antd';
import { NodeIndexOutlined, SearchOutlined } from '@ant-design/icons';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { EmptyState } from '../../shared/EmptyState';
import { lazyDialog } from '../../shared/lazyDialog';
import { MathText } from '../../shared/math/MathText';
import { QueryError } from '../../shared/QueryError';
import { useDebouncedValue } from '../../shared/useDebouncedValue';
import { usePage } from '../../shared/usePage';
import { listQuestions, PAGE_SIZE, type Question } from '../questions/api';
import { SUBJECTS_KEY, useSubjects } from '../questions/subjects';
import { TopicSelect } from '../questions/TopicSelect';
import { AutoPickDialog } from './AutoPickDialog';
import styles from './ExamEditorPage.module.css';

const BulkImportDialog = lazyDialog(() => import('../questions/BulkImportDialog').then((m) => m.BulkImportDialog));
const QuestionFormDialog = lazyDialog(
    () => import('../questions/QuestionFormDialog').then((m) => m.QuestionFormDialog),
);

type Props = {
    examId: number;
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
export function QuestionBankPanel({ examId, addedIds, full, remaining, onAdd, onAddMany }: Props) {
    const [keyword, setKeyword] = useState('');
    const [topicId, setTopicId] = useState<number | null>(null);
    const [creating, setCreating] = useState(false);
    const [importing, setImporting] = useState(false);
    const [picking, setPicking] = useState(false);
    useEffect(() => BulkImportDialog.preload(), []);
    const queryClient = useQueryClient();
    const subjects = useSubjects().data ?? [];
    const search = useDebouncedValue(keyword.trim(), 300);
    const [page, setPage] = usePage(search, topicId);

    const questions = useQuery({
        queryKey: ['questions', page, search, 'topic', topicId],
        queryFn: () => listQuestions(page, search, { topicId }),
        placeholderData: keepPreviousData,
    });

    /** Câu mới làm đổi số câu trên cây môn › chuyên đề. */
    function refresh(): void {
        void queryClient.invalidateQueries({ queryKey: ['questions'] });
        void queryClient.invalidateQueries({ queryKey: SUBJECTS_KEY });
    }

    const data = questions.data;

    return (
        <section className={styles.panel} aria-labelledby="bank-title">
            <Flex wrap justify="space-between" align="center" gap={8}>
                <h2 id="bank-title" className={styles.panelTitle}>Thêm từ ngân hàng</h2>
                <Flex wrap gap={8}>
                    <Button disabled={full} icon={<NodeIndexOutlined />} onClick={() => setPicking(true)}>Bốc theo ma trận</Button>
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
                {subjects.length > 0 && (
                    <TopicSelect
                        subjects={subjects}
                        value={topicId}
                        onChange={setTopicId}
                        placeholder="Mọi chuyên đề"
                        aria-label="Lọc theo chuyên đề"
                    />
                )}
            </div>

            {full && <Alert type="warning" showIcon title="Đề đã đủ 100 câu, không thêm được nữa." />}
            {questions.isError && (
                <QueryError error={questions.error} onRetry={() => void questions.refetch()} />
            )}
            {questions.isPending && <Skeleton active />}

            {data !== undefined && data.content.length === 0 && (
                <EmptyState
                    compact
                    icon={search === '' ? undefined : <SearchOutlined />}
                    title={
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
                        {/* Không tải muộn như ListPagination: tải lỗi là cả màn soạn đề bị thay bằng trang lỗi, mất phần chưa lưu. */}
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
                        refresh();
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
                        refresh();
                    }}
                />
            )}
            {picking && (
                <AutoPickDialog
                    examId={examId}
                    excludeIds={[...addedIds]}
                    remaining={remaining}
                    onClose={() => setPicking(false)}
                    onPicked={(picked) => {
                        setPicking(false);
                        onAddMany(picked);
                    }}
                />
            )}
        </section>
    );
}
