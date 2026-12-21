import { useEffect, useRef, useState } from 'react';
import { Alert, App, Button, Drawer, Flex, InputNumber, Modal, Select, Skeleton, Table } from 'antd';
import { FilterOutlined, TeamOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { cardTableClass, labelCell } from '../../shared/cardTable';
import { EmptyState } from '../../shared/EmptyState';
import { ApiError } from '../../shared/http';
import { QueryError } from '../../shared/QueryError';
import { StatusView } from '../../shared/StatusView';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { formatClock, formatTimeOfDay, remainingMs } from '../attempt/clock';
import { SessionHeader } from '../sessions/SessionHeader';
import { extendTime, getEvents, getMonitor, lockAttempt, type MonitorRow, type ReceivedMonitor } from './api';
import styles from './Monitor.module.css';
import { eventText, filtersFor, formatOfflineDuration, inClass, matches, newViolators, stateLabel, type Filter } from './monitorFilters';

/** Polling 5 giây theo ADR-0020; kỳ thi đã đóng thì chỉ xem lại, không cần tải. */
const POLL_MS = 5_000;
const NARROW_MEDIA = '(max-width: 992px)';

function useNarrowViewport(): boolean {
    const [narrow, setNarrow] = useState(() =>
        typeof window !== 'undefined' && typeof window.matchMedia === 'function'
            ? window.matchMedia(NARROW_MEDIA).matches
            : false);

    useEffect(() => {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
            return undefined;
        }
        const mql = window.matchMedia(NARROW_MEDIA);
        const onChange = (event: MediaQueryListEvent) => setNarrow(event.matches);
        setNarrow(mql.matches);
        mql.addEventListener('change', onChange);
        return () => mql.removeEventListener('change', onChange);
    }, []);

    return narrow;
}

export function MonitorPage() {
    const id = Number(useParams().sessionId);
    const monitor = useQuery({
        queryKey: ['monitor', id],
        queryFn: () => getMonitor(id),
        enabled: Number.isInteger(id),
        refetchInterval: (query) => {
            const status = query.state.data?.status;
            return status === 'CLOSED' || status === 'CANCELLED' ? false : POLL_MS;
        },
    });

    const notFound = !Number.isInteger(id)
        || (monitor.error instanceof ApiError && monitor.error.code === 'SESSION_NOT_FOUND');
    if (notFound) {
        return (
            <StatusView
                centered={false}
                status="404"
                title="Không tìm thấy kỳ thi"
                subTitle="Kỳ thi không tồn tại hoặc thuộc giáo viên khác."
                actionLabel="Về danh sách kỳ thi"
                to="/teacher/sessions"
            />
        );
    }
    if (monitor.data === undefined) {
        if (monitor.isError) {
            return <QueryError error={monitor.error} onRetry={() => void monitor.refetch()} />;
        }
        return <Skeleton active paragraph={{ rows: 8 }} />;
    }
    return <MonitorBoard monitor={monitor.data} />;
}

function studentName(row: MonitorRow): string {
    return row.fullName ?? row.username ?? 'Học sinh không rõ tên';
}

function MonitorBoard({ monitor }: { monitor: ReceivedMonitor }) {
    useDocumentTitle(`${monitor.title} – Giám sát`);
    const isNarrow = useNarrowViewport();
    const [filter, setFilter] = useState<Filter>('ALL');
    const [classroomId, setClassroomId] = useState<number | null>(null);
    const [selectedId, setSelectedId] = useState<number | null>(monitor.students[0]?.studentId ?? null);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [now, setNow] = useState(() => Date.now());

    // Đồng hồ "Còn lại" chạy từng giây giữa hai lần tải.
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);

    const closed = monitor.status === 'CLOSED';
    const byClass = monitor.classrooms.length > 0;
    const everyone = monitor.students;
    // Lớp vừa bị bỏ khỏi kỳ thi thì thôi lọc. Cảnh báo bên dưới luôn tính cả kỳ thi, không theo lớp đang lọc.
    const classroom = monitor.classrooms.find((c) => c.id === classroomId);
    const students = inClass(everyone, classroom);
    const filters = filtersFor(monitor.proctored, byClass, closed);
    const activeFilter: Filter = filters.some((f) => f.key === filter) ? filter : 'ALL';
    const shown = students.filter((row) => matches(activeFilter, row));
    const offlineRows = monitor.proctored
        ? everyone.filter((row) => row.connectionStatus === 'OFFLINE')
        : [];

    // Học sinh vừa có vi phạm mới (so với lần tải trước, 5 giây một lần): làm nổi tới khi giáo viên bấm xem.
    const lastCounts = useRef<Map<number, number> | null>(null);
    const [fresh, setFresh] = useState<Set<number>>(() => new Set());
    useEffect(() => {
        const ids = newViolators(lastCounts.current, everyone);
        lastCounts.current = new Map(everyone.map((row) => [row.studentId, row.violationCount]));
        if (ids.length > 0) {
            setFresh((old) => new Set([...old, ...ids]));
        }
    }, [everyone]);

    function select(studentId: number): void {
        setSelectedId(studentId);
        if (isNarrow) {
            setDrawerOpen(true);
        }
        setFresh((old) => {
            if (!old.has(studentId)) {
                return old;
            }
            const next = new Set(old);
            next.delete(studentId);
            return next;
        });
    }

    const freshRows = everyone.filter((row) => fresh.has(row.studentId));
    const selected = students.find((row) => row.studentId === selectedId) ?? students[0];
    const total = monitor.totalQuestions;
    const inProgressCount = students.filter((row) => row.status === 'IN_PROGRESS').length;
    const submittedCount = students.filter((row) => row.status === 'SUBMITTED' || row.status === 'EXPIRED').length;
    const flaggedCount = students.filter((row) => row.violationCount > 0 || row.status === 'LOCKED').length;
    const offlineCount = monitor.proctored ? students.filter((row) => row.connectionStatus === 'OFFLINE').length : 0;
    const notJoinedCount = students.filter((row) => row.status === 'NOT_JOINED').length;

    function timeLeft(row: MonitorRow): string {
        if (row.status === 'NOT_JOINED') {
            return '—';
        }
        if (row.status !== 'IN_PROGRESS' || row.deadline === null) {
            return row.status === 'NOT_STARTED' ? 'Chưa bắt đầu' : 'Đã kết thúc';
        }
        return formatClock(remainingMs(row.deadline, monitor.serverTime, monitor.receivedAt, now));
    }

    const columns: ColumnsType<MonitorRow> = [
        {
            title: 'Học sinh',
            key: 'student',
            render: (_, row) => {
                const here = row.studentId === selected?.studentId;
                return (
                    <button
                        type="button"
                        aria-pressed={here}
                        className={styles.nameButton}
                        onClick={() => select(row.studentId)}
                    >
                        {studentName(row)}
                    </button>
                );
            },
        },
        {
            title: 'Trạng thái',
            key: 'status',
            width: 170,
            ...labelCell('Trạng thái'),
            render: (_, row) => {
                const offlineFor = row.connectionStatus === 'OFFLINE'
                    ? formatOfflineDuration(row.lastSeenAt, monitor.serverTime, monitor.receivedAt, now)
                    : null;
                return (
                    <div className={styles.statusCell}>
                        <span className={styles[`tag_${row.status}`]}>{stateLabel(row.status, closed)}</span>
                        {row.connectionStatus === 'ONLINE' && (
                            <span className={styles.connOnline}>
                                <span aria-hidden="true" className={styles.dotOnline} />
                                Trực tuyến
                            </span>
                        )}
                        {row.connectionStatus === 'OFFLINE' && (
                            <span className={styles.connOffline}>
                                <span aria-hidden="true" className={styles.dotOffline} />
                                {offlineFor !== null ? `Mất kết nối · ${offlineFor}` : 'Chưa có tín hiệu'}
                            </span>
                        )}
                    </div>
                );
            },
        },
        {
            title: 'Đã làm',
            key: 'progress',
            width: 160,
            ...labelCell('Đã làm'),
            render: (_, row) => {
                if (row.status === 'NOT_JOINED') {
                    return <span className={styles.muted}>—</span>;
                }
                const percent = total === 0 ? 0 : Math.round((row.answeredCount / total) * 100);
                return (
                    <div className={styles.progressCell}>
                        <div className={styles.progress}>
                            <div aria-hidden="true" className={styles.bar}>
                                <div className={styles.barFill} style={{ width: `${percent}%` }} />
                            </div>
                            <span className={styles.tabular}>{row.answeredCount}/{total}</span>
                        </div>
                        {row.status === 'IN_PROGRESS' && row.currentQuestion !== null && (
                            <div className={styles.currentQuestion}>Đang xem câu {row.currentQuestion}</div>
                        )}
                    </div>
                );
            },
        },
        {
            title: 'Còn lại',
            key: 'timeLeft',
            width: 120,
            ...labelCell('Còn lại'),
            render: (_, row) => (
                <span className={row.status === 'IN_PROGRESS' ? styles.tabular : styles.muted}>
                    {timeLeft(row)}
                </span>
            ),
        },
        {
            title: 'Vi phạm',
            key: 'violations',
            width: 130,
            ...labelCell('Vi phạm'),
            render: (_, row) => (
                <span className={styles.violationCell}>
                    <span className={row.violationCount >= 3 ? styles.vioHigh : row.violationCount > 0 ? styles.vio : styles.vioNone}>
                        {row.violationCount}
                    </span>
                    {fresh.has(row.studentId) && <span className={styles.freshBadge}>Mới</span>}
                </span>
            ),
        },
    ];

    return (
        <Flex vertical gap={24}>
            <SessionHeader
                sessionId={monitor.sessionId}
                title={monitor.title}
                status={monitor.status}
                current="monitor"
                proctored={monitor.proctored}
            />

            {!monitor.proctored && (monitor.status === 'SCHEDULED' || monitor.status === 'OPEN') && (
                <Alert
                    type="info"
                    showIcon
                    title="Kỳ thi đang tắt giám sát: không ghi rời tab, thoát toàn màn hình và không theo dõi trạng thái kết nối. Vi phạm đã ghi trước đó vẫn hiện bên dưới. Bật lại ở tab Tổng quan."
                />
            )}

            {monitor.status === 'SCHEDULED' && (
                <Alert type="info" showIcon title={byClass
                    ? 'Kỳ thi chưa mở. Học sinh đã vào phòng chờ có trạng thái Chưa bắt đầu, còn lại là Chưa vào.'
                    : 'Kỳ thi chưa mở. Học sinh đã nhập mã hiện ở đây với trạng thái Chưa bắt đầu.'} />
            )}

            <div className={styles.summaryStrip} aria-label="Tóm tắt giám sát">
                {byClass && (
                    <div className={styles.summaryCard}>
                        <span className={styles.summaryLabel}>{stateLabel('NOT_JOINED', closed)}</span>
                        <span className={styles.summaryValue}>{notJoinedCount}</span>
                    </div>
                )}
                <div className={styles.summaryCard}>
                    <span className={styles.summaryLabel}>Đang làm</span>
                    <span className={styles.summaryValue}>{inProgressCount}</span>
                </div>
                <div className={styles.summaryCard}>
                    <span className={styles.summaryLabel}>Đã nộp</span>
                    <span className={styles.summaryValue}>{submittedCount}</span>
                </div>
                <div className={styles.summaryCard}>
                    <span className={styles.summaryLabel}>Có cảnh báo</span>
                    <span className={flaggedCount > 0 ? styles.summaryValueWarn : styles.summaryValue}>
                        {flaggedCount}
                    </span>
                </div>
                {monitor.proctored && (
                    <div className={styles.summaryCard}>
                        <span className={styles.summaryLabel}>Mất kết nối</span>
                        <span className={offlineCount > 0 ? styles.summaryValueDanger : styles.summaryValue}>
                            {offlineCount}
                        </span>
                    </div>
                )}
            </div>

            <div className={styles.toolbar}>
                <div role="group" aria-label="Lọc học sinh" className={styles.filters}>
                    {monitor.classrooms.length > 1 && (
                        <Select<number | 'ALL'>
                            className={styles.classFilter}
                            aria-label="Lọc theo lớp"
                            options={[
                                { value: 'ALL', label: 'Tất cả lớp' },
                                ...monitor.classrooms.map((c) => ({ value: c.id, label: c.name })),
                            ]}
                            value={classroom?.id ?? 'ALL'}
                            onChange={(value) => setClassroomId(value === 'ALL' ? null : value)}
                        />
                    )}
                    {filters.map(({ key, label }) => (
                        <button
                            key={key}
                            type="button"
                            aria-pressed={activeFilter === key}
                            className={activeFilter === key ? styles.filterOn : styles.filter}
                            onClick={() => setFilter(key)}
                        >
                            {label} ({students.filter((row) => matches(key, row)).length})
                        </button>
                    ))}
                </div>
                <div className={styles.muted}>
                    {closed ? 'Kỳ thi đã kết thúc, đang xem lại' : 'Tự cập nhật mỗi 5 giây'}
                </div>
            </div>

            {offlineRows.length > 0 && (
                <Alert
                    type="warning"
                    showIcon
                    title={`${offlineRows.length} học sinh đang mất kết nối: ${offlineRows.map(studentName).join(', ')}.`}
                    description="Trình duyệt không gửi tín hiệu quá 45 giây (có thể do rớt mạng hoặc đã đóng tab). Mất kết nối không bị tính là vi phạm — hãy kiểm tra và cộng giờ nếu cần."
                    action={activeFilter !== 'OFFLINE' ? (
                        <Button
                            onClick={() => {
                                setClassroomId(null);
                                setFilter('OFFLINE');
                            }}
                        >
                            Xem danh sách
                        </Button>
                    ) : undefined}
                />
            )}

            {freshRows.length > 0 && (
                <Alert
                    type="warning"
                    showIcon
                    title={`${freshRows.length} học sinh vừa có vi phạm mới: ${freshRows.map(studentName).join(', ')}.`}
                    description="Bấm tên học sinh để xem nhật ký. Dòng được đánh dấu cho tới khi bạn bấm xem."
                    action={<Button onClick={() => setFresh(new Set())}>Đã xem hết</Button>}
                />
            )}

            <div className={styles.columns}>
                <div className={styles.tablePanel}>
                    <Table<MonitorRow>
                        className={`${styles.table} ${cardTableClass}`}
                        rowKey="studentId"
                        columns={columns}
                        dataSource={shown}
                        pagination={false}
                        scroll={{ x: 640 }}
                        rowClassName={(row) => [
                            row.studentId === selected?.studentId ? styles.rowSelected : '',
                            fresh.has(row.studentId)
                                ? styles.rowFresh
                                : row.connectionStatus === 'OFFLINE' ? styles.rowOffline : '',
                        ].filter(Boolean).join(' ')}
                        locale={{
                            emptyText: students.length === 0 && byClass ? (
                                <EmptyState
                                    icon={<TeamOutlined />}
                                    title="Lớp được giao chưa có học sinh nào"
                                    description="Học sinh vào lớp bằng mã lớp sẽ hiện ở đây, tự cập nhật mỗi 5 giây."
                                />
                            ) : students.length === 0 ? (
                                <EmptyState
                                    icon={<TeamOutlined />}
                                    title="Chưa có học sinh nào nhập mã"
                                    description="Gửi mã tham gia ở tab Tổng quan cho học sinh. Ai nhập mã sẽ hiện ở đây, tự cập nhật mỗi 5 giây."
                                />
                            ) : (
                                <EmptyState
                                    compact
                                    icon={<FilterOutlined />}
                                    title="Không có học sinh nào trong nhóm này."
                                />
                            ),
                        }}
                    />
                </div>

                {!isNarrow && selected !== undefined && (
                    <StudentPanel key={selected.studentId} monitor={monitor} row={selected} now={now} />
                )}
            </div>

            <Drawer
                open={isNarrow && drawerOpen && selected !== undefined}
                onClose={() => setDrawerOpen(false)}
                placement="right"
                size={400}
                title={selected !== undefined ? studentName(selected) : 'Nhật ký học sinh'}
            >
                {selected !== undefined && (
                    <StudentPanel key={selected.studentId} monitor={monitor} row={selected} now={now} inDrawer />
                )}
            </Drawer>
        </Flex>
    );
}

/** Nhật ký và thao tác cho học sinh đang chọn. */
function StudentPanel({
    monitor,
    row,
    now,
    inDrawer = false,
}: {
    monitor: ReceivedMonitor;
    row: MonitorRow;
    now: number;
    inDrawer?: boolean;
}) {
    const { message, modal } = App.useApp();
    const queryClient = useQueryClient();
    const [extendOpen, setExtendOpen] = useState(false);
    const [minutes, setMinutes] = useState<number | null>(10);
    const attemptId = row.attemptId;
    const name = studentName(row);

    const events = useQuery({
        queryKey: ['monitor-events', monitor.sessionId, attemptId],
        queryFn: () => getEvents(monitor.sessionId, attemptId!),
        enabled: attemptId !== null,
        refetchInterval: monitor.status === 'CLOSED' ? false : POLL_MS,
    });

    const act = useMutation({
        mutationFn: ({ run }: { run: () => Promise<void>; successMessage: string }) => run(),
        onSuccess: (_, { successMessage }) => {
            setExtendOpen(false);
            message.success(successMessage);
            void queryClient.invalidateQueries({ queryKey: ['monitor', monitor.sessionId] });
            void queryClient.invalidateQueries({ queryKey: ['monitor-events', monitor.sessionId, attemptId] });
            void queryClient.invalidateQueries({ queryKey: ['session-results', monitor.sessionId] });
        },
        onError: (error) => {
            // Bài vừa kết thúc (nộp, hết giờ) thì thao tác không còn hợp lệ: đóng hộp thoại và tải lại.
            setExtendOpen(false);
            message.error(error.message);
            void queryClient.invalidateQueries({ queryKey: ['monitor', monitor.sessionId] });
        },
    });

    function confirmLock(): void {
        modal.confirm({
            title: `Khóa bài của ${name}?`,
            content: 'Bài kết thúc ngay và được chấm từ các đáp án đã lưu. Không mở lại được.',
            okText: 'Khóa bài',
            okButtonProps: { danger: true },
            cancelText: 'Hủy',
            onOk: () => act.mutateAsync({
                run: () => lockAttempt(attemptId!),
                successMessage: `Đã khóa bài của ${name}`,
            }).catch(() => undefined),
        });
    }

    const log = events.data?.content ?? [];
    const offlineFor = row.connectionStatus === 'OFFLINE'
        ? formatOfflineDuration(row.lastSeenAt, monitor.serverTime, monitor.receivedAt, now)
        : null;

    return (
        <aside aria-label="Nhật ký học sinh" className={inDrawer ? styles.drawerPanel : styles.panel}>
            <div>
                {!inDrawer && <h2 className={styles.panelTitle}>{name}</h2>}
                <div className={styles.muted}>{stateLabel(row.status, monitor.status === 'CLOSED')}, {row.violationCount} lần vi phạm</div>
                {row.connectionStatus === 'ONLINE' && (
                    <div className={styles.presenceLine}>
                        <span className={styles.connOnline}>
                            <span aria-hidden="true" className={styles.dotOnline} />
                            Trực tuyến
                        </span>
                        {row.lastSeenAt !== null && (
                            <span className={styles.tabular}>· tín hiệu lúc {formatTimeOfDay(new Date(row.lastSeenAt))}</span>
                        )}
                        {row.currentQuestion !== null && <span>· đang xem câu {row.currentQuestion}</span>}
                    </div>
                )}
                {row.connectionStatus === 'OFFLINE' && (
                    <div className={styles.presenceLine}>
                        <span className={styles.connOffline}>
                            <span aria-hidden="true" className={styles.dotOffline} />
                            {offlineFor !== null ? `Mất kết nối (${offlineFor})` : 'Mất kết nối'}
                        </span>
                        {row.lastSeenAt !== null ? (
                            <span className={styles.tabular}>· lần cuối {formatTimeOfDay(new Date(row.lastSeenAt))}</span>
                        ) : (
                            <span>· chưa nhận được tín hiệu nào</span>
                        )}
                        {row.currentQuestion !== null && <span>· câu gần nhất: {row.currentQuestion}</span>}
                    </div>
                )}
            </div>

            {row.status === 'IN_PROGRESS' && attemptId !== null && (
                <div className={styles.actions}>
                    <Button
                        className={styles.extendButton}
                        onClick={() => {
                            setMinutes(10);
                            setExtendOpen(true);
                        }}
                    >
                        Cộng giờ
                    </Button>
                    <Button danger onClick={confirmLock}>Khóa bài</Button>
                </div>
            )}

            <h3 className={styles.logTitle}>Nhật ký</h3>
            {attemptId === null && (
                <div className={styles.muted}>
                    {row.status !== 'NOT_JOINED' ? 'Học sinh chưa bắt đầu làm bài.'
                        : monitor.status === 'CLOSED' ? 'Học sinh vắng thi.' : 'Học sinh chưa vào phòng chờ.'}
                </div>
            )}
            {attemptId !== null && events.isPending && <Skeleton active paragraph={{ rows: 3 }} title={false} />}
            {events.isError && <QueryError error={events.error} />}
            {attemptId !== null && events.data !== undefined && log.length === 0 && (
                <div className={styles.muted}>Chưa có sự kiện nào.</div>
            )}
            {log.length > 0 && (
                <ol className={styles.log}>
                    {log.map((event) => (
                        <li key={event.id}>
                            <span className={styles.logTime}>{formatTimeOfDay(new Date(event.receivedAt))}</span>
                            <span className={event.violation ? styles.logViolation : undefined}>{eventText(event.type, event.detail)}</span>
                        </li>
                    ))}
                </ol>
            )}

            <Modal
                open={extendOpen}
                title={`Cộng giờ cho ${name}`}
                okText="Cộng giờ"
                cancelText="Hủy"
                confirmLoading={act.isPending}
                okButtonProps={{ disabled: minutes === null || minutes < 1 }}
                onOk={() => act.mutate({
                    run: () => extendTime(attemptId!, minutes!),
                    successMessage: `Đã cộng ${minutes!} phút cho ${name}`,
                })}
                onCancel={() => setExtendOpen(false)}
            >
                <div className={styles.field}>
                    <label htmlFor="extend-minutes" className={styles.label}>Số phút cộng thêm</label>
                    <InputNumber
                        id="extend-minutes"
                        aria-describedby="extend-minutes-help"
                        size="large"
                        min={1}
                        precision={0}
                        value={minutes}
                        onChange={setMinutes}
                    />
                </div>
                <p id="extend-minutes-help" className={styles.muted}>
                    Bài này có thể kết thúc sau giờ đóng kỳ thi. Kỳ thi sẽ chờ bài này xong mới đóng.
                </p>
            </Modal>
        </aside>
    );
}
