import { useEffect, useState } from 'react';
import { Button, Input, Pagination, Skeleton, Tabs } from 'antd';
import { CalendarOutlined } from '@ant-design/icons';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { EmptyState } from '../../shared/EmptyState';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { formatTimeRange, SESSION_STATUS_LABEL } from '../sessions/format';
import { joinSession, listMySessions, PAGE_SIZE, type MySession } from './api';
import { HISTORY_STALE_MS, HistoryList } from './HistoryList';
import { ATTEMPT_LABEL, joinErrorText } from './labels';
import styles from './MySessions.module.css';
import { HISTORY_TAB, nextStep } from './nextStep';

export function MySessionsPage() {
    useDocumentTitle('Kỳ thi của tôi');
    // Tab nằm trên URL để bấm "Quay lại" từ trang bài làm về đúng tab lịch sử.
    const [searchParams, setSearchParams] = useSearchParams();
    const tab = searchParams.get('tab') === HISTORY_TAB ? HISTORY_TAB : 'upcoming';

    // Tải sẵn trang đầu của cả hai tab: lần đầu đổi tab hiện ngay dữ liệu, không nháy khung chờ rồi mới ra bảng.
    const queryClient = useQueryClient();
    useEffect(() => {
        for (const scope of ['UPCOMING', 'PAST'] as const) {
            void queryClient.prefetchQuery({
                queryKey: ['my-sessions', scope, 0],
                queryFn: () => listMySessions(scope, 0),
                // Dữ liệu còn mới thì không tải lại mỗi lần quay về trang này.
                staleTime: scope === 'PAST' ? HISTORY_STALE_MS : 0,
            });
        }
    }, [queryClient]);

    return (
        <div className={styles.page}>
            <PageHeader title="Kỳ thi của tôi" />

            <JoinForm />

            <Tabs
                activeKey={tab}
                onChange={(key) => setSearchParams(key === HISTORY_TAB ? { tab: HISTORY_TAB } : {}, { replace: true })}
                items={[
                    { key: 'upcoming', label: 'Sắp tới', children: <UpcomingList /> },
                    { key: HISTORY_TAB, label: 'Lịch sử điểm', children: <HistoryList /> },
                ]}
            />
        </div>
    );
}

/** Tab "Sắp tới": kỳ thi chưa mở, đang mở mà chưa làm, và bài đang làm dở; việc gần nhất lên đầu. */
function UpcomingList() {
    const [page, setPage] = useState(0);
    const sessions = useQuery({
        queryKey: ['my-sessions', 'UPCOMING', page],
        queryFn: () => listMySessions('UPCOMING', page),
        placeholderData: keepPreviousData,
        // Không polling (ADR-0024): tải khi vào trang, khi quay lại tab, và sau khi tham gia, bắt đầu hay nộp
        // bài. Thẻ có cũ thì nút "Vào phòng chờ" vẫn đúng; phòng chờ nhận tin kỳ thi mở qua SSE.
    });
    const data = sessions.data;

    return (
        <section aria-label="Kỳ thi sắp tới">
            {sessions.isError && <QueryError error={sessions.error} onRetry={() => void sessions.refetch()} />}
            {sessions.isPending && <Skeleton active paragraph={{ rows: 4 }} />}
            {data !== undefined && data.content.length === 0 && (
                <EmptyState
                    compact
                    icon={<CalendarOutlined />}
                    title="Không có kỳ thi nào sắp tới."
                    description="Nhập mã giáo viên đưa để tham gia."
                />
            )}
            {data !== undefined && data.content.length > 0 && (
                <>
                    <ul className={styles.list}>
                        {data.content.map((session) => <SessionCard key={session.id} session={session} />)}
                    </ul>
                    <Pagination
                        className={styles.pagination}
                        current={data.page + 1}
                        pageSize={PAGE_SIZE}
                        total={data.totalElements}
                        hideOnSinglePage
                        showSizeChanger={false}
                        onChange={(next) => setPage(next - 1)}
                    />
                </>
            )}
        </section>
    );
}

/** Nhập mã giáo viên đưa; đúng thì vào thẳng phòng chờ. */
function JoinForm() {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const [code, setCode] = useState('');
    const [touched, setTouched] = useState(false);

    const join = useMutation({
        mutationFn: joinSession,
        onSuccess: (session) => {
            queryClient.setQueryData(['my-session', session.id], session);
            void queryClient.invalidateQueries({ queryKey: ['my-sessions'] });
            navigate(`/student/sessions/${session.id}`);
        },
    });

    // Sửa mã thì ẩn lỗi cũ, để học sinh không tưởng mã mới cũng sai.
    const { reset } = join;
    useEffect(() => reset(), [code, reset]);

    const trimmed = code.trim();
    const emptyError = touched && trimmed === '' ? 'Nhập mã tham gia' : null;
    const error = join.error;
    const errorText = emptyError ?? (error === null ? null : joinErrorText(error));

    function submit(): void {
        setTouched(true);
        if (trimmed !== '') {
            join.mutate(trimmed);
        }
    }

    return (
        <section className={styles.joinPanel} aria-labelledby="join-title">
            <h2 id="join-title" className={styles.sectionTitle}>Tham gia kỳ thi</h2>
            <form
                className={styles.joinForm}
                noValidate
                onSubmit={(e) => {
                    e.preventDefault();
                    submit();
                }}
            >
                <div className={styles.joinField}>
                    <label htmlFor="access-code" className={styles.label}>Mã tham gia</label>
                    <Input
                        id="access-code"
                        size="large"
                        className={styles.codeInput}
                        maxLength={20}
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="VD: K7Q2MX"
                        value={code}
                        status={errorText === null ? undefined : 'error'}
                        aria-describedby={errorText === null ? 'access-code-hint' : 'access-code-error'}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                    />
                    {errorText === null
                        ? <div id="access-code-hint" className={styles.muted}>Mã gồm 6 ký tự, giáo viên đưa trước giờ thi.</div>
                        : <div id="access-code-error" role="alert" className={styles.fieldError}>{errorText}</div>}
                </div>
                <Button type="primary" size="large" htmlType="submit" loading={join.isPending} className={styles.joinButton}>
                    Tham gia
                </Button>
            </form>
        </section>
    );
}

/** Thẻ của tab "Sắp tới"; bài đã làm xong nằm ở tab lịch sử nên thẻ không hiện điểm. */
function SessionCard({ session }: { session: MySession }) {
    const step = nextStep(session);

    return (
        <li className={styles.card}>
            <div className={styles.cardBody}>
                <div className={styles.cardTitle}>{session.title}</div>
                <div className={styles.muted}>
                    {formatTimeRange(session.startAt, session.endAt).join(' · ')}
                </div>
                <div className={styles.cardStatus}>
                    {session.attemptStatus === null
                        ? SESSION_STATUS_LABEL[session.status]
                        : ATTEMPT_LABEL[session.attemptStatus]}
                </div>
                {step.note !== null && <div className={styles.muted}>{step.note}</div>}
            </div>
            {step.to !== null && (
                <Link to={step.to} className={step.primary ? styles.primaryLink : styles.secondaryLink}>
                    {step.label}
                </Link>
            )}
        </li>
    );
}
