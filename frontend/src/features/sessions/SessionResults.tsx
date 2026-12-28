import { useEffect, useRef, useState } from 'react';
import { Button, Flex, Segmented, Select, Table, Tooltip } from 'antd';
import { EyeOutlined, FilterOutlined, TeamOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';
import { cardTableClass, labelCell } from '../../shared/cardTable';
import { EmptyState } from '../../shared/EmptyState';
import { QueryError } from '../../shared/QueryError';
import { TableSkeleton } from '../../shared/Skeletons';
import { StatusTag } from '../../shared/StatusTag';
import { usePage } from '../../shared/usePage';
import { getResults, PAGE_SIZE, type ResultFilter, type Session, type StudentResultRow } from './api';
import { AttemptStatusTag } from './AttemptStatusTag';
import { ATTEMPT_STATUS_LABEL, formatDateTime, formatScore, notJoinedLabel } from './format';
import { attemptPath } from './paths';
import { QuickPeekDialog } from './QuickPeekDialog';
import { StudentAttemptList } from './StudentAttemptList';
import styles from './Sessions.module.css';

type Filter = ResultFilter | 'ALL';

const FILTERS: { value: Filter; label: string }[] = [
    { value: 'ALL', label: 'Tất cả' },
    { value: 'NOT_STARTED', label: 'Chưa làm' },
    ...(['IN_PROGRESS', 'SUBMITTED', 'EXPIRED', 'LOCKED'] as const).map((s) => ({ value: s, label: ATTEMPT_STATUS_LABEL[s] })),
];

/** Học sinh đã vào hoặc được giao kỳ thi, và điểm của từng người; giáo viên luôn thấy điểm, không phụ thuộc cài đặt của học sinh. */
export function SessionResults({ session }: { session: Session }) {
    const [filter, setFilter] = useState<Filter>('ALL');
    const [pickedClass, setPickedClass] = useState<number | null>(null);
    /** Bài đang mở xem nhanh. */
    const [peeking, setPeeking] = useState<number | null>(null);
    const navigate = useNavigate();
    const location = useLocation();
    const sectionRef = useRef<HTMLElement>(null);

    // Từ trang bài làm bấm "Kết quả" thì cuộn thẳng tới bảng điểm.
    useEffect(() => {
        if ((location.state as { scrollTo?: string } | null)?.scrollTo === 'results') {
            sectionRef.current?.scrollIntoView({ block: 'start' });
        }
    }, [location.state]);

    // Kỳ thi giao cho lớp thì biết cả người chưa vào (ADR-0037); vào bằng mã thì không biết ai lẽ ra phải thi.
    const byClass = session.accessMode === 'CLASS' && session.status !== 'CANCELLED';
    const absentLabel = notJoinedLabel(session.status === 'CLOSED');
    // Lớp đang lọc có thể vừa bị bỏ khỏi kỳ thi ở phần cài đặt.
    const classroomId = session.classrooms.some((c) => c.id === pickedClass) ? pickedClass : null;
    const [page, setPage] = usePage(filter, classroomId);
    const filters = byClass
        ? [...FILTERS.slice(0, 1), { value: 'NOT_JOINED' as const, label: absentLabel }, ...FILTERS.slice(1)]
        : FILTERS;

    const results = useQuery({
        queryKey: ['session-results', session.id, page, filter, classroomId],
        queryFn: () => getResults(session.id, page, filter === 'ALL' ? null : filter, classroomId),
        placeholderData: keepPreviousData,
        // Lúc chờ và lúc thi học sinh vào, nộp liên tục; xong rồi thì không đổi nữa.
        refetchInterval: session.status === 'CLOSED' ? false : 10_000,
    });

    const data = results.data;
    // Kỳ thi cho làm nhiều lần (ADR-0026): điểm là lần cao nhất, trạng thái là lần mới nhất, mở dòng để xem từng lần.
    const multiple = session.maxAttempts !== 1 || (data?.students.content.some((row) => row.attemptCount > 1) ?? false);
    const columns: ColumnsType<StudentResultRow> = [
        {
            title: 'Học sinh',
            key: 'student',
            width: 180,
            render: (_, row) => (
                <>
                    <div className={styles.studentName}>{row.fullName ?? 'Không rõ tên'}</div>
                    {row.username !== null && <div className={styles.muted}>{row.username}</div>}
                </>
            ),
        },
        {
            title: 'Trạng thái',
            key: 'status',
            width: 130,
            ...labelCell('Trạng thái'),
            render: (_, row) => {
                if (row.joinedAt === null) {
                    return <StatusTag tone="neutral" icon={null}>{absentLabel}</StatusTag>;
                }
                return row.attemptStatus === null
                    ? <StatusTag tone="neutral">Chưa làm</StatusTag>
                    : <AttemptStatusTag status={row.attemptStatus} />;
            },
        },
        ...(multiple ? [{
            title: 'Số lần',
            key: 'attempts',
            width: 72,
            ...labelCell('Số lần'),
            render: (_: unknown, row: StudentResultRow) => <span className={styles.tabular}>{row.attemptCount}</span>,
        }] : []),
        {
            title: 'Số câu đúng',
            key: 'correct',
            width: 92,
            ...labelCell('Số câu đúng'),
            render: (_, row) => (
                <span className={styles.tabular}>
                    {row.correctCount === null ? '—' : `${row.correctCount}/${data?.totalQuestions ?? 0}`}
                </span>
            ),
        },
        {
            title: multiple ? 'Điểm cao nhất' : 'Điểm',
            key: 'score',
            width: 100,
            ...labelCell(multiple ? 'Điểm cao nhất' : 'Điểm'),
            render: (_, row) => (
                <span className={styles.tabular}>
                    {row.score === null ? '—' : <strong>{formatScore(row.score)}</strong>}
                </span>
            ),
        },
        {
            title: 'Kết thúc lúc',
            key: 'submittedAt',
            width: 126,
            ...labelCell('Kết thúc lúc'),
            render: (_, row) => (
                <span className={styles.tabular}>
                    {row.submittedAt === null ? '—' : formatDateTime(row.submittedAt)}
                </span>
            ),
        },
        {
            key: 'actions',
            width: 160,
            align: 'right',
            // Màn vừa phải cuộn ngang thì nút vẫn nằm trong tầm mắt.
            fixed: 'right',
            render: (_, row) => row.attemptId !== null && (
                <Flex gap={4} justify="flex-end">
                    <Tooltip title="Xem nhanh">
                        <Button
                            type="text"
                            icon={<EyeOutlined />}
                            aria-label={`Xem nhanh bài của ${row.fullName ?? row.username ?? 'học sinh'}`}
                            onClick={() => setPeeking(row.attemptId)}
                        />
                    </Tooltip>
                    {/* Có href thật: bấm chuột giữa hoặc Ctrl+bấm mở tab mới; bấm thường thì chuyển trang không tải lại. */}
                    <Button
                        href={attemptPath(session.id, row.attemptId)}
                        aria-label={`Xem bài của ${row.fullName ?? row.username ?? 'học sinh'}`}
                        onClick={(event) => {
                            if (row.attemptId !== null && !isNewTabClick(event)) {
                                event.preventDefault();
                                navigate(attemptPath(session.id, row.attemptId));
                            }
                        }}
                    >
                        Xem bài
                    </Button>
                </Flex>
            ),
        },
    ];

    const summary = data?.summary;

    return (
        <section ref={sectionRef} className={styles.panel} aria-labelledby="results-title">
            <Flex wrap justify="space-between" align="baseline" gap={8}>
                <h2 id="results-title" className={styles.panelTitle}>Học sinh và điểm</h2>
                {data !== undefined && (
                    <span className={styles.metaText}>
                        Thang điểm {data.maxScore}{data.totalQuestions > 0 && `, ${data.totalQuestions} câu`}
                    </span>
                )}
            </Flex>

            {summary !== undefined && (
                <div className={byClass ? styles.statsGroupsByClass : styles.statsGroups}>
                    <dl className={styles.stats} aria-label="Tình trạng tham gia">
                        <div><dt>Đã vào</dt><dd>{summary.participantCount}</dd></div>
                        {byClass && <div><dt>{absentLabel}</dt><dd>{summary.notJoinedCount}</dd></div>}
                        <div><dt>Chưa làm</dt><dd>{summary.notStartedCount}</dd></div>
                        <div><dt>Đang làm</dt><dd>{summary.inProgressCount}</dd></div>
                        <div><dt>Đã xong</dt><dd>{summary.finishedCount}</dd></div>
                    </dl>
                    <dl className={styles.statsScore} aria-label="Thống kê điểm">
                        <div><dt>Trung bình</dt><dd>{summary.averageScore === null ? '—' : formatScore(summary.averageScore)}</dd></div>
                        <div><dt>Cao nhất</dt><dd>{summary.highestScore === null ? '—' : formatScore(summary.highestScore)}</dd></div>
                        <div><dt>Thấp nhất</dt><dd>{summary.lowestScore === null ? '—' : formatScore(summary.lowestScore)}</dd></div>
                    </dl>
                </div>
            )}

            <Flex wrap gap={12} align="center">
                {byClass && session.classrooms.length > 1 && (
                    <Select<number | 'ALL'>
                        className={styles.classFilter}
                        aria-label="Lọc theo lớp"
                        options={[
                            { value: 'ALL', label: 'Tất cả lớp' },
                            ...session.classrooms.map((c) => ({ value: c.id, label: c.name })),
                        ]}
                        value={classroomId ?? 'ALL'}
                        onChange={(value) => setPickedClass(value === 'ALL' ? null : value)}
                    />
                )}
                <Segmented<Filter>
                    className={styles.filter}
                    aria-label="Lọc học sinh theo trạng thái bài làm"
                    options={filters}
                    value={filter}
                    onChange={setFilter}
                />
            </Flex>

            {results.isError && <QueryError error={results.error} onRetry={() => void results.refetch()} />}

            {results.isPending && <TableSkeleton />}

            {data !== undefined && (
                <Table<StudentResultRow>
                    className={cardTableClass}
                    rowKey="studentId"
                    columns={columns}
                    dataSource={data.students.content}
                    loading={results.isFetching && results.isPlaceholderData}
                    scroll={{ x: 850 }}
                    expandable={multiple ? {
                        rowExpandable: (row) => row.attemptCount > 0,
                        expandedRowRender: (row) => (
                            <StudentAttemptList
                                sessionId={session.id}
                                studentId={row.studentId}
                                totalQuestions={data.totalQuestions}
                                bestScore={row.score}
                                onView={(attemptId) => navigate(attemptPath(session.id, attemptId))}
                            />
                        ),
                    } : undefined}
                    locale={{
                        emptyText: (
                            <EmptyState
                                compact
                                icon={filter === 'ALL' ? <TeamOutlined /> : <FilterOutlined />}
                                title={filter === 'ALL'
                                    ? byClass ? 'Lớp được giao chưa có học sinh nào.' : 'Chưa có học sinh nào nhập mã.'
                                    : 'Không có học sinh nào ở trạng thái này.'}
                            />
                        ),
                    }}
                    pagination={{
                        current: data.students.page + 1,
                        pageSize: PAGE_SIZE,
                        total: data.students.totalElements,
                        showSizeChanger: false,
                        hideOnSinglePage: true,
                        showTotal: (total) => `${total} học sinh`,
                        onChange: (next) => setPage(next - 1),
                    }}
                />
            )}

            {peeking !== null && (
                <QuickPeekDialog sessionId={session.id} attemptId={peeking} onClose={() => setPeeking(null)} />
            )}
        </section>
    );
}

/** Bấm kèm Ctrl / Cmd / Shift hoặc chuột giữa: để trình duyệt mở tab hay cửa sổ mới. */
function isNewTabClick(event: { button: number; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }): boolean {
    return event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey;
}
