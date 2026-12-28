import { useEffect, useState } from 'react';
import { App, Button, Flex, Input, Table } from 'antd';
import { FileTextOutlined, FilterOutlined, SearchOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { cardTableClass, labelCell } from '../../shared/cardTable';
import { EmptyState } from '../../shared/EmptyState';
import { lazyDialog } from '../../shared/lazyDialog';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { TableSkeleton } from '../../shared/Skeletons';
import { useDebouncedValue } from '../../shared/useDebouncedValue';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { usePage } from '../../shared/usePage';
import { formatDateTime } from '../sessions/format';
import { getAnyExam, listAllExams, PAGE_SIZE, type AdminExam } from './api';
import styles from './Admin.module.css';
import { TeacherFilterTag, TeacherLink, type Teacher } from './TeacherFilter';

const ExamPreviewDialog = lazyDialog(() => import('../exams/ExamPreviewDialog').then((m) => m.ExamPreviewDialog));

/** Đề của mọi giáo viên, chỉ xem (ADR-0030): bấm tên đề để xem thử như học sinh, kèm đáp án. */
export function AdminExamsPage() {
    useDocumentTitle('Đề thi');
    const [keyword, setKeyword] = useState('');
    const search = useDebouncedValue(keyword.trim(), 300);
    const [teacher, setTeacher] = useState<Teacher | null>(null);
    const [page, setPage] = usePage(teacher?.id ?? null, search);
    const [previewId, setPreviewId] = useState<number | null>(null);

    const exams = useQuery({
        queryKey: ['admin', 'exams', page, teacher?.id ?? null, search],
        queryFn: () => listAllExams(page, { teacherId: teacher?.id ?? null, keyword: search }),
        placeholderData: keepPreviousData,
    });

    const data = exams.data;
    const columns: ColumnsType<AdminExam> = [
        {
            title: 'Đề thi',
            key: 'title',
            render: (_, exam) => (
                <Button type="link" className={styles.titleButton} onClick={() => setPreviewId(exam.id)}>
                    {exam.title}
                </Button>
            ),
        },
        {
            title: 'Giáo viên',
            key: 'teacher',
            width: 200,
            ...labelCell('Giáo viên'),
            render: (_, exam) => <TeacherLink id={exam.teacherId} name={exam.teacherName} onPick={setTeacher} />,
        },
        {
            title: 'Số câu',
            key: 'questionCount',
            width: 100,
            ...labelCell('Số câu'),
            render: (_, exam) => exam.questionCount,
        },
        {
            title: 'Thời gian làm',
            key: 'duration',
            width: 130,
            ...labelCell('Thời gian làm'),
            render: (_, exam) => (exam.durationMinutes === null ? <span className={styles.muted}>Chưa đặt</span> : `${exam.durationMinutes} phút`),
        },
        {
            title: 'Sửa lần cuối',
            key: 'updatedAt',
            width: 180,
            ...labelCell('Sửa lần cuối'),
            render: (_, exam) => formatDateTime(exam.updatedAt),
        },
    ];

    return (
        <Flex vertical gap={20}>
            <PageHeader title="Đề thi" subtitle={data !== undefined ? `${data.totalElements} đề` : undefined} />

            <div className={styles.toolbar}>
                <Input
                    className={styles.search}
                    allowClear
                    aria-label="Tìm đề theo tên"
                    prefix={<SearchOutlined aria-hidden="true" className={styles.searchIcon} />}
                    placeholder="Tìm theo tên đề..."
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                />
                <TeacherFilterTag teacher={teacher} onClear={() => setTeacher(null)} />
            </div>

            {exams.isError && <QueryError error={exams.error} onRetry={() => void exams.refetch()} />}

            {exams.isPending && <TableSkeleton />}

            {data !== undefined && (
                <Table<AdminExam>
                    className={`${styles.table} ${cardTableClass}`}
                    rowKey="id"
                    columns={columns}
                    dataSource={data.content}
                    loading={exams.isFetching && exams.isPlaceholderData}
                    scroll={{ x: 760 }}
                    locale={{
                        emptyText: search === '' && teacher === null
                            ? <EmptyState compact icon={<FileTextOutlined />} title="Chưa có đề thi nào." />
                            : <EmptyState compact icon={<FilterOutlined />} title="Không có đề nào khớp bộ lọc." />,
                    }}
                    pagination={{
                        current: data.page + 1,
                        pageSize: PAGE_SIZE,
                        total: data.totalElements,
                        showSizeChanger: false,
                        hideOnSinglePage: true,
                        showTotal: (total) => `${total} đề`,
                        onChange: (next) => setPage(next - 1),
                    }}
                />
            )}

            {previewId !== null && <ExamPreview id={previewId} onClose={() => setPreviewId(null)} />}
        </Flex>
    );
}

/** Tải đề rồi mở hộp xem thử; lỗi thì báo và đóng. */
function ExamPreview({ id, onClose }: { id: number; onClose: () => void }) {
    const { message } = App.useApp();
    const exam = useQuery({ queryKey: ['admin', 'exam', id], queryFn: () => getAnyExam(id) });

    // Tải hộp xem thử cùng lúc với đề, không đợi đề về rồi mới tải.
    useEffect(() => ExamPreviewDialog.preload(), []);

    useEffect(() => {
        if (exam.isError) {
            message.error(exam.error.message);
            onClose();
        }
    }, [exam.isError, exam.error, message, onClose]);

    if (exam.data === undefined) {
        return null;
    }
    return (
        <ExamPreviewDialog
            title={exam.data.title}
            durationMinutes={exam.data.durationMinutes}
            questions={exam.data.questions.map(({ questionId, position: _, ...rest }) => ({ id: questionId, ...rest }))}
            onClose={onClose}
        />
    );
}
