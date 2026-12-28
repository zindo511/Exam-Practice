import { useEffect, useRef, useState } from 'react';
import { Alert, App, Button, Drawer, Flex, InputNumber, Modal, Select, Skeleton } from 'antd';
import { FilterOutlined, TeamOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { EmptyState } from '../../shared/EmptyState';
import { ApiError } from '../../shared/http';
import { QueryError } from '../../shared/QueryError';
import { PageSkeleton } from '../../shared/Skeletons';
import { StatusView } from '../../shared/StatusView';
import { Ticking } from '../../shared/Ticking';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { formatClock, formatTimeOfDay, remainingMs } from '../attempt/clock';
import { SessionHeader } from '../sessions/SessionHeader';
import { extendTime, getEvents, getMonitor, lockAttempt, type MonitorRow, type ReceivedMonitor } from './api';
import styles from './Monitor.module.css';
import { eventText, filtersFor, formatOfflineDuration, inClass, matches, newViolators, stateLabel, type Filter } from './monitorFilters';

/** Polling 5 giây theo ADR-0020; kỳ thi đã đóng thì chỉ xem lại, không cần tải. */
const POLL_MS = 5_000;
/** Dưới mốc này không đủ chỗ đặt khung học sinh bên cạnh, nên mở ở ngăn trượt. */
const NARROW_MEDIA = '(max-width: 992px)';

function useNarrowViewport(): boolean {
    const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW_MEDIA).matches);

    useEffect(() => {
        const mql = window.matchMedia(NARROW_MEDIA);
        const onChange = () => setNarrow(mql.matches);
        mql.addEventListener('change', onChange);
        return () => mql.removeEventListener('change', onChange);
    }, []);

    return narrow;
}

/** Các chặng của học sinh, xếp như trên thanh tình hình: từ xong tới chưa vào. */
const STAGES: Filter[] = ['ENDED', 'IN_PROGRESS', 'NOT_STARTED', 'NOT_JOINED'];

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
        return <PageSkeleton />;
    }
    return <MonitorBoard monitor={monitor.data} />;
}

function studentName(row: MonitorRow): string {
    return row.fullName ?? row.username ?? 'Học sinh không rõ tên';
}

/** Đồng hồ còn lại của bài đang làm; bài chưa bắt đầu hoặc đã xong thì không có. */
function TimeLeft({ row, monitor }: { row: MonitorRow; monitor: ReceivedMonitor }) {
    const { deadline } = row;
    if (row.status !== 'IN_PROGRESS' || deadline === null) {
        return null;
    }
    return <Ticking read={(now) => formatClock(remainingMs(deadline, monitor.serverTime, monitor.receivedAt, now))} />;
}

/** "Mất kết nối 2 phút", tự tăng; chưa từng có tín hiệu thì không biết đã bao lâu. */
function offlineDuration(row: MonitorRow, monitor: ReceivedMonitor, now: number): string | null {
    return formatOfflineDuration(row.lastSeenAt, monitor.serverTime, monitor.receivedAt, now);
}

/** Giờ mở hoặc giờ đóng kèm đếm ngược. */
function scheduleText(monitor: ReceivedMonitor, now: number): string {
    if (monitor.status === 'CLOSED') {
        return 'Kỳ thi đã kết thúc, đang xem lại';
    }
    if (monitor.status === 'CANCELLED') {
        return 'Kỳ thi đã hủy';
    }
    const scheduled = monitor.status === 'SCHEDULED';
    const at = scheduled ? monitor.startAt : monitor.endAt;
    const left = remainingMs(at, monitor.serverTime, monitor.receivedAt, now);
    // Quá giờ đóng mà kỳ thi còn mở: đang chờ bài được cộng giờ (ADR-0018).
    if (left <= 0) {
        return scheduled ? 'Đang mở kỳ thi' : 'Đã quá giờ đóng, đang chờ các bài còn lại';
    }
    return `${scheduled ? 'Mở' : 'Đóng'} sau ${formatClock(left)}`;
}

function MonitorBoard({ monitor }: { monitor: ReceivedMonitor }) {
    useDocumentTitle(`${monitor.title} – Giám sát`);
    const isNarrow = useNarrowViewport();
    const [filter, setFilter] = useState<Filter>('ALL');
    const [classroomId, setClassroomId] = useState<number | null>(null);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [drawerOpen, setDrawerOpen] = useState(false);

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
        setDrawerOpen(isNarrow);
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
    // Khung bên cạnh luôn có một học sinh: chưa bấm ai thì là người đầu danh sách đang hiện.
    const selected = everyone.find((row) => row.studentId === selectedId) ?? shown[0];
    const countOf = (key: Filter) => students.filter((row) => matches(key, row)).length;
    const stages = STAGES.flatMap((key) => filters.filter((f) => f.key === key));
    // Tắt giám sát thì chỉ còn nhóm "Có vi phạm" khi có vi phạm ghi từ trước.
    const concerns = filters.filter(({ key }) => key === 'OFFLINE'
        || (key === 'VIOLATION' && (monitor.proctored || activeFilter === key || countOf(key) > 0)));

    const filterButton = ({ key, label }: { key: Filter; label: string }) => {
        const count = countOf(key);
        return (
            <button
                key={key}
                type="button"
                aria-pressed={activeFilter === key}
                className={styles.filter}
                onClick={() => setFilter(key)}
            >
                <span className={count > 0 ? styles[`count_${key}`] ?? styles.count : styles.countZero}>{count}</span>
                <span className={styles.filterLabel}>
                    {STAGES.includes(key) && <span aria-hidden="true" className={styles[`key_${key}`]} />}
                    {label}
                </span>
            </button>
        );
    };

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
                    title="Kỳ thi đang tắt giám sát"
                    description="Bạn vẫn xem được tiến độ làm bài, nhưng rời tab, thoát toàn màn hình và mất kết nối không được ghi lại. Bật lại ở tab Tổng quan."
                />
            )}

            <section aria-label="Tình hình phòng thi" className={styles.overview}>
                <div className={styles.overviewHead}>
                    <strong className={styles.schedule}><Ticking read={(now) => scheduleText(monitor, now)} /></strong>
                    {(monitor.status === 'SCHEDULED' || monitor.status === 'OPEN') && (
                        <span className={styles.muted}>Tự cập nhật mỗi 5 giây</span>
                    )}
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
                </div>
                <div aria-hidden="true" className={styles.stageBar}>
                    {stages.map(({ key }) => countOf(key) > 0 && (
                        <span key={key} className={styles[`stage_${key}`]} style={{ flexGrow: countOf(key) }} />
                    ))}
                </div>
                <div role="group" aria-label="Lọc học sinh" className={styles.filters}>
                    {filters.filter((f) => f.key === 'ALL').map(filterButton)}
                    {stages.map(filterButton)}
                    {concerns.length > 0 && <div className={styles.concerns}>{concerns.map(filterButton)}</div>}
                </div>
            </section>

            {offlineRows.length > 0 && (
                <Alert
                    className={styles.alert}
                    type="warning"
                    showIcon
                    title={(
                        <span className={styles.alertLine}>
                            {offlineRows.length} học sinh đang mất kết nối:
                            <StudentLinks rows={offlineRows} onSelect={select} />
                        </span>
                    )}
                    action={activeFilter !== 'OFFLINE' ? (
                        <Button
                            size="small"
                            onClick={() => {
                                setClassroomId(null);
                                setFilter('OFFLINE');
                            }}
                        >
                            Chỉ xem nhóm này
                        </Button>
                    ) : undefined}
                />
            )}

            {freshRows.length > 0 && (
                <Alert
                    className={styles.alert}
                    type="warning"
                    showIcon
                    title={(
                        <span className={styles.alertLine}>
                            {freshRows.length} học sinh vừa có vi phạm mới:
                            <StudentLinks rows={freshRows} onSelect={select} />
                        </span>
                    )}
                    action={<Button size="small" onClick={() => setFresh(new Set())}>Đã xem hết</Button>}
                />
            )}

            <div className={styles.columns}>
                {shown.length === 0 ? (
                    <div className={styles.emptyRoom}>
                        {students.length === 0 && byClass ? (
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
                        )}
                    </div>
                ) : (
                    <ul aria-label="Học sinh" className={styles.room}>
                        {shown.map((row) => (
                            <li key={row.studentId}>
                                <Seat
                                    monitor={monitor}
                                    row={row}
                                    fresh={fresh.has(row.studentId)}
                                    selected={row.studentId === selected?.studentId && (!isNarrow || drawerOpen)}
                                    onSelect={() => select(row.studentId)}
                                />
                            </li>
                        ))}
                    </ul>
                )}

                {!isNarrow && selected !== undefined && (
                    <aside aria-label="Học sinh đang xem" className={styles.sidePanel}>
                        <h2 className={styles.panelTitle}>{studentName(selected)}</h2>
                        <StudentPanel key={selected.studentId} monitor={monitor} row={selected} />
                    </aside>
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
                    <StudentPanel key={selected.studentId} monitor={monitor} row={selected} />
                )}
            </Drawer>
        </Flex>
    );
}

/** Tên học sinh trong thông báo; bấm vào là khung bên cạnh hiện học sinh đó. */
function StudentLinks({ rows, onSelect }: { rows: MonitorRow[]; onSelect: (studentId: number) => void }) {
    return (
        <>
            {rows.map((row) => (
                <button key={row.studentId} type="button" className={styles.studentLink} onClick={() => onSelect(row.studentId)}>
                    {studentName(row)}
                </button>
            ))}
        </>
    );
}

type SeatProps = {
    monitor: ReceivedMonitor;
    row: MonitorRow;
    /** Vừa có vi phạm mới mà giáo viên chưa bấm xem. */
    fresh: boolean;
    selected: boolean;
    onSelect: () => void;
};

/** Một "chỗ ngồi" trong phòng thi: ai, đang ở đâu, còn bao lâu, có gì cần để ý. */
function Seat({ monitor, row, fresh, selected, onSelect }: SeatProps) {
    const total = monitor.totalQuestions;
    const offline = row.connectionStatus === 'OFFLINE';
    const started = row.attemptId !== null;
    const className = [
        styles.seat,
        row.status === 'NOT_JOINED' ? styles.seatEmpty : '',
        fresh ? styles.seatFresh : offline ? styles.seatOffline : '',
    ].filter(Boolean).join(' ');

    return (
        <button type="button" aria-pressed={selected} className={className} onClick={onSelect}>
            <span className={styles.seatHead}>
                <span className={styles.seatName}>{studentName(row)}</span>
                {row.violationCount > 0 && (
                    <span className={row.violationCount >= 3 ? styles.vioHigh : styles.vio}>
                        {row.violationCount} vi phạm{fresh && ' mới'}
                    </span>
                )}
            </span>
            <span className={styles.seatLine}>
                <span className={styles[`state_${row.status}`]}>{stateLabel(row.status, monitor.status === 'CLOSED')}</span>
                {offline ? (
                    <span className={styles.offlineText}>
                        <Ticking
                            read={(now) => {
                                const duration = offlineDuration(row, monitor, now);
                                return duration !== null ? `Mất kết nối ${duration}` : 'Chưa có tín hiệu';
                            }}
                        />
                    </span>
                ) : row.status === 'IN_PROGRESS' && row.currentQuestion !== null && (
                    <span className={styles.muted}>Đang xem câu {row.currentQuestion}</span>
                )}
            </span>
            {started && (
                <span className={styles.seatFoot}>
                    <span aria-hidden="true" className={styles.bar}>
                        <span
                            className={row.status === 'IN_PROGRESS' ? styles.barFill : styles.barFillEnded}
                            style={{ width: `${total === 0 ? 0 : Math.round((row.answeredCount / total) * 100)}%` }}
                        />
                    </span>
                    <span className={styles.seatLine}>
                        <span className={styles.muted}>{row.answeredCount}/{total} câu</span>
                        {row.status === 'IN_PROGRESS' && (
                            <strong title="Thời gian còn lại" className={styles.seatTime}>
                                <span className={styles.seatClock}><TimeLeft row={row} monitor={monitor} /></span>
                            </strong>
                        )}
                    </span>
                </span>
            )}
        </button>
    );
}

/** Nhật ký và thao tác cho học sinh đang chọn. */
function StudentPanel({
    monitor,
    row,
}: {
    monitor: ReceivedMonitor;
    row: MonitorRow;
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

    return (
        <div className={styles.panel}>
            <div>
                <span className={styles[`state_${row.status}`]}>{stateLabel(row.status, monitor.status === 'CLOSED')}</span>
                {row.connectionStatus === 'ONLINE' && (
                    <div className={styles.presenceLine}>
                        <span className={styles.connOnline}>
                            <span aria-hidden="true" className={styles.dotOnline} />
                            Trực tuyến
                        </span>
                        {row.lastSeenAt !== null && (
                            <span className={styles.tabular}>Tín hiệu lúc {formatTimeOfDay(new Date(row.lastSeenAt))}</span>
                        )}
                        {row.currentQuestion !== null && <span>Đang xem câu {row.currentQuestion}</span>}
                    </div>
                )}
                {row.connectionStatus === 'OFFLINE' && (
                    <div className={styles.presenceLine}>
                        <span className={styles.connOffline}>
                            <span aria-hidden="true" className={styles.dotOffline} />
                            <Ticking
                                read={(now) => {
                                    const duration = offlineDuration(row, monitor, now);
                                    return duration !== null ? `Mất kết nối (${duration})` : 'Mất kết nối';
                                }}
                            />
                        </span>
                        {row.lastSeenAt !== null ? (
                            <span className={styles.tabular}>Tín hiệu cuối lúc {formatTimeOfDay(new Date(row.lastSeenAt))}</span>
                        ) : (
                            <span>Chưa nhận được tín hiệu nào</span>
                        )}
                        {row.currentQuestion !== null && <span>Câu gần nhất: {row.currentQuestion}</span>}
                        <span>
                            Không có tín hiệu quá 45 giây, có thể do rớt mạng hoặc đã đóng tab. Không tính là vi phạm;
                            hãy kiểm tra và cộng giờ nếu cần.
                        </span>
                    </div>
                )}
            </div>

            {attemptId !== null && (
                <dl className={styles.facts}>
                    <div>
                        <dt>Đã làm</dt>
                        <dd>{row.answeredCount}/{monitor.totalQuestions}</dd>
                    </div>
                    {row.status === 'IN_PROGRESS' && (
                        <div>
                            <dt>Còn lại</dt>
                            <dd><TimeLeft row={row} monitor={monitor} /></dd>
                        </div>
                    )}
                    <div>
                        <dt>Vi phạm</dt>
                        <dd className={row.violationCount > 0 ? styles.factWarn : undefined}>{row.violationCount}</dd>
                    </div>
                </dl>
            )}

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
        </div>
    );
}
