import { useEffect, useLayoutEffect, useRef } from 'react';
import { Button, Select, Skeleton, Tooltip } from 'antd';
import { CheckCircleFilled, LeftOutlined, RightOutlined } from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError } from '../../shared/http';
import { QueryError } from '../../shared/QueryError';
import { StatusView } from '../../shared/StatusView';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { getAttempt, getRoster, listStudentAttempts, type StudentResultRow } from './api';
import { AttemptReview } from './AttemptReview';
import { attemptPath } from './paths';
import { ATTEMPT_STATUS_LABEL, formatScore } from './format';
import { useReviewed } from './reviewed';
import styles from './AttemptReviewPage.module.css';
import sessionStyles from './Sessions.module.css';

/** Bài đang làm thì tải lại định kỳ để thấy câu học sinh vừa chọn. */
const IN_PROGRESS_POLL_MS = 5_000;
/** Kỳ thi chưa xong thì danh sách học sinh còn đổi (vào làm, nộp bài). */
const ROSTER_POLL_MS = 15_000;

/**
 * Trang xem bài làm của một học sinh. Thanh chuyển học sinh dính ở đầu trang: nút trước / sau (hoặc phím ← →) và ô
 * chọn nhanh có cả lớp kèm trạng thái, điểm, dấu đã xem, nên duyệt hết lớp không phải quay về danh sách kết quả.
 */
export function AttemptReviewPage() {
    const params = useParams();
    const sessionId = Number(params.sessionId);
    const attemptId = Number(params.attemptId);
    const valid = Number.isInteger(sessionId) && Number.isInteger(attemptId);
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { reviewed, markReviewed } = useReviewed(sessionId);

    const attempt = useQuery({
        queryKey: ['attempt', sessionId, attemptId],
        queryFn: () => getAttempt(sessionId, attemptId),
        enabled: valid,
        refetchInterval: (query) => (query.state.data?.status === 'IN_PROGRESS' ? IN_PROGRESS_POLL_MS : false),
    });
    const roster = useQuery({
        queryKey: ['session-roster', sessionId],
        queryFn: () => getRoster(sessionId),
        enabled: valid,
        refetchInterval: (query) => (query.state.data?.status === 'CLOSED' ? false : ROSTER_POLL_MS),
    });

    const data = attempt.data;
    // Chỉ chuyển giữa học sinh đã có bài; mỗi em đứng ở lần làm mới nhất.
    const students = (roster.data?.rows ?? []).filter((row) => row.attemptId !== null);
    const index = students.findIndex((row) => row.attemptId === attemptId || row.studentId === data?.studentId);
    const current = index === -1 ? undefined : students[index];
    const previous = index > 0 ? students[index - 1] : undefined;
    const next = index !== -1 && index + 1 < students.length ? students[index + 1] : undefined;
    const name = data === undefined ? 'học sinh' : (data.fullName ?? data.username ?? 'học sinh');

    useDocumentTitle(`Bài làm của ${name}${roster.data === undefined ? '' : ` – ${roster.data.title}`}`);

    useEffect(() => {
        if (data !== undefined) {
            markReviewed(data.attemptId);
        }
    }, [data, markReviewed]);

    // Mở bài khác (từ danh sách kết quả hay thanh chuyển học sinh) thì bắt đầu từ đầu bài, không giữ chỗ cuộn cũ.
    useLayoutEffect(() => {
        window.scrollTo({ top: 0 });
    }, [attemptId]);

    // Tải sẵn bài của em trước và em sau, để bấm chuyển là hiện ngay.
    useEffect(() => {
        for (const row of [previous, next]) {
            if (row?.attemptId != null) {
                const id = row.attemptId;
                void queryClient.prefetchQuery({
                    queryKey: ['attempt', sessionId, id],
                    queryFn: () => getAttempt(sessionId, id),
                });
            }
        }
    }, [previous, next, queryClient, sessionId]);

    function open(row: StudentResultRow | undefined): void {
        if (row?.attemptId != null) {
            navigate(attemptPath(sessionId, row.attemptId));
        }
    }

    // Phím ← → chuyển học sinh, trừ khi đang gõ trong ô nhập hoặc ô chọn.
    const openRef = useRef(open);
    openRef.current = open;
    const neighbours = useRef({ previous, next });
    neighbours.current = { previous, next };
    useEffect(() => {
        function onKey(event: KeyboardEvent): void {
            const target = event.target as HTMLElement | null;
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
                || target?.closest('input, textarea, select, [contenteditable="true"], .ant-select') != null) {
                return;
            }
            if (event.key === 'ArrowLeft' && neighbours.current.previous !== undefined) {
                event.preventDefault();
                openRef.current(neighbours.current.previous);
            } else if (event.key === 'ArrowRight' && neighbours.current.next !== undefined) {
                event.preventDefault();
                openRef.current(neighbours.current.next);
            }
        }
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    // Đáy của thanh chuyển học sinh, để bảng câu dính ngay bên dưới nó (CSS `--review-sticky-top`).
    const pageRef = useRef<HTMLDivElement>(null);
    const navRef = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const nav = navRef.current;
        const page = pageRef.current;
        if (nav === null || page === null) {
            return undefined;
        }
        const update = () => {
            const top = Number.parseFloat(getComputedStyle(nav).top) || 0;
            page.style.setProperty('--review-sticky-top', `${top + nav.offsetHeight}px`);
        };
        update();
        const observer = new ResizeObserver(update);
        observer.observe(nav);
        window.addEventListener('resize', update);
        return () => {
            observer.disconnect();
            window.removeEventListener('resize', update);
        };
    }, []);

    if (!valid || (attempt.error instanceof ApiError && attempt.error.status === 404)) {
        return (
            <StatusView
                centered={false}
                status="404"
                title="Không tìm thấy bài làm"
                subTitle="Bài làm không tồn tại hoặc thuộc kỳ thi của giáo viên khác."
                actionLabel="Về danh sách kỳ thi"
                to="/teacher/sessions"
            />
        );
    }

    const reviewedCount = students.filter((row) => row.attemptId !== null && reviewed.has(row.attemptId)).length;

    return (
        <div ref={pageRef} className={styles.page}>
            <div ref={navRef} className={styles.nav} data-review-nav="">
                <div className={styles.navStart}>
                    <Link
                        to={`/teacher/sessions/${sessionId}`}
                        state={{ scrollTo: 'results' }}
                        className={styles.back}
                    >
                        <LeftOutlined aria-hidden="true" /> Kết quả
                    </Link>
                    {roster.data !== undefined && <span className={styles.sessionTitle}>{roster.data.title}</span>}
                </div>

                <div className={styles.navCenter}>
                    <Tooltip title={previous === undefined ? undefined : `${nameOf(previous)} (phím ←)`}>
                        <Button
                            icon={<LeftOutlined />}
                            disabled={previous === undefined}
                            aria-label={previous === undefined ? 'Không có học sinh trước' : `Học sinh trước: ${nameOf(previous)}`}
                            onClick={() => open(previous)}
                        />
                    </Tooltip>
                    <Select<number>
                        className={styles.picker}
                        classNames={{ popup: { root: styles.pickerPopup } }}
                        aria-label="Chọn học sinh để xem bài"
                        showSearch={{
                            filterOption: (input, option) => (option?.search ?? '').includes(input.trim().toLowerCase()),
                        }}
                        value={current?.studentId}
                        placeholder={roster.isPending ? 'Đang tải danh sách…' : 'Chọn học sinh'}
                        loading={roster.isPending}
                        popupMatchSelectWidth={420}
                        listHeight={420}
                        onChange={(studentId) => open(students.find((row) => row.studentId === studentId))}
                        options={students.map((row, i) => ({
                            value: row.studentId,
                            label: nameOf(row),
                            search: `${nameOf(row)} ${row.username ?? ''}`.toLowerCase(),
                            row,
                            order: i + 1,
                        }))}
                        labelRender={(option) => (
                            <span className={styles.pickerLabel}>
                                <span className={styles.pickerName}>{option.label}</span>
                                {index !== -1 && <span className={styles.pickerCount}>{index + 1}/{students.length}</span>}
                            </span>
                        )}
                        optionRender={(option) => (
                            <StudentOption
                                row={option.data.row}
                                order={option.data.order}
                                maxScore={roster.data?.maxScore ?? 10}
                                seen={option.data.row.attemptId !== null && reviewed.has(option.data.row.attemptId)}
                            />
                        )}
                    />
                    <Tooltip title={next === undefined ? undefined : `${nameOf(next)} (phím →)`}>
                        <Button
                            icon={<RightOutlined />}
                            iconPlacement="end"
                            type="primary"
                            disabled={next === undefined}
                            aria-label={next === undefined ? 'Không có học sinh sau' : `Học sinh sau: ${nameOf(next)}`}
                            onClick={() => open(next)}
                        >
                            <span className={styles.nextText}>Học sinh sau</span>
                        </Button>
                    </Tooltip>
                </div>

                <div className={styles.navEnd}>
                    {students.length > 0 && (
                        <span className={styles.progress}>
                            Đã xem <strong>{reviewedCount}</strong>/{students.length} bài
                        </span>
                    )}
                    {current !== undefined && current.attemptCount > 1 && data !== undefined && (
                        <AttemptPicker
                            sessionId={sessionId}
                            studentId={current.studentId}
                            attemptId={data.attemptId}
                            onPick={(id) => navigate(attemptPath(sessionId, id))}
                        />
                    )}
                </div>
            </div>

            <div className={styles.body}>
                <h1 className={styles.title}>
                    {data === undefined ? 'Bài làm' : `Bài làm của ${name}`}
                    {data !== undefined && data.attemptNumber > 1 && <span className={styles.titleNote}> · lần {data.attemptNumber}</span>}
                </h1>
                {attempt.isError && <QueryError error={attempt.error} onRetry={() => void attempt.refetch()} />}
                {attempt.isPending && <Skeleton active paragraph={{ rows: 10 }} />}
                {data !== undefined && <AttemptReview attempt={data} />}
            </div>
        </div>
    );
}

function nameOf(row: StudentResultRow): string {
    return row.fullName ?? row.username ?? 'Không rõ tên';
}

/** Một dòng trong ô chọn học sinh: số thứ tự, dấu đã xem, tên, trạng thái bài và điểm. */
function StudentOption({ row, order, maxScore, seen }: {
    row: StudentResultRow;
    order: number;
    maxScore: number;
    seen: boolean;
}) {
    return (
        <span className={styles.option}>
            <span className={styles.optionOrder}>{order}</span>
            <span className={seen ? styles.seen : styles.unseen} title={seen ? 'Đã xem' : 'Chưa xem'}>
                {seen ? <CheckCircleFilled aria-label="Đã xem" /> : <span aria-label="Chưa xem" />}
            </span>
            <span className={styles.optionName}>
                {nameOf(row)}
                {row.username !== null && <span className={styles.optionUser}>{row.username}</span>}
            </span>
            {row.attemptStatus !== null && (
                <span className={sessionStyles[`attemptTag_${row.attemptStatus}`]}>
                    {ATTEMPT_STATUS_LABEL[row.attemptStatus]}
                </span>
            )}
            <span className={styles.optionScore}>
                {row.score === null ? '—' : `${formatScore(row.score)}/${maxScore}`}
            </span>
        </span>
    );
}

/** Học sinh làm nhiều lần (ADR-0026): chọn lần để xem; mặc định là lần mới nhất. */
function AttemptPicker({ sessionId, studentId, attemptId, onPick }: {
    sessionId: number;
    studentId: number;
    attemptId: number;
    onPick: (attemptId: number) => void;
}) {
    const attempts = useQuery({
        queryKey: ['student-attempts', sessionId, studentId],
        queryFn: () => listStudentAttempts(sessionId, studentId),
    });
    return (
        <Select<number>
            size="small"
            aria-label="Chọn lần làm"
            className={styles.attemptPicker}
            value={attemptId}
            loading={attempts.isPending}
            onChange={onPick}
            options={(attempts.data ?? []).map((a) => ({
                value: a.attemptId,
                label: `Lần ${a.attemptNumber}${a.score === null ? '' : ` · ${formatScore(a.score)} điểm`}`,
            }))}
        />
    );
}
