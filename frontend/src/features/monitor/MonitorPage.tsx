import { useEffect, useRef, useState } from 'react';
import { Alert, App, Button, Flex, InputNumber, Modal, Result, Skeleton } from 'antd';
import { FilterOutlined, TeamOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { EmptyState } from '../../shared/EmptyState';
import { ApiError } from '../../shared/http';
import { QueryError } from '../../shared/QueryError';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { formatClock, formatTimeOfDay, remainingMs } from '../attempt/clock';
import { SessionHeader } from '../sessions/SessionHeader';
import { extendTime, getEvents, getMonitor, lockAttempt, type MonitorRow, type ReceivedMonitor } from './api';
import styles from './Monitor.module.css';
import { eventText, FILTER_LABEL, matches, newViolators, STATE_LABEL, type Filter } from './monitorFilters';

/** Polling 5 giây theo ADR-0020; kỳ thi đã đóng thì chỉ xem lại, không cần tải. */
const POLL_MS = 5_000;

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
            <Result
                status="404"
                title="Không tìm thấy kỳ thi"
                subTitle="Kỳ thi không tồn tại hoặc thuộc giáo viên khác."
                extra={<Link to="/teacher/sessions">Về danh sách kỳ thi</Link>}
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
    const [filter, setFilter] = useState<Filter>('ALL');
    const [selectedId, setSelectedId] = useState<number | null>(monitor.students[0]?.studentId ?? null);
    const [now, setNow] = useState(() => Date.now());

    // Đồng hồ "Còn lại" chạy từng giây giữa hai lần tải.
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);

    const students = monitor.students;
    const shown = students.filter((row) => matches(filter, row));

    // Học sinh vừa có vi phạm mới (so với lần tải trước, 5 giây một lần): làm nổi tới khi giáo viên bấm xem.
    const lastCounts = useRef<Map<number, number> | null>(null);
    const [fresh, setFresh] = useState<Set<number>>(() => new Set());
    useEffect(() => {
        const ids = newViolators(lastCounts.current, students);
        lastCounts.current = new Map(students.map((row) => [row.studentId, row.violationCount]));
        if (ids.length > 0) {
            setFresh((old) => new Set([...old, ...ids]));
        }
    }, [students]);

    function select(studentId: number): void {
        setSelectedId(studentId);
        setFresh((old) => {
            if (!old.has(studentId)) {
                return old;
            }
            const next = new Set(old);
            next.delete(studentId);
            return next;
        });
    }

    const freshRows = students.filter((row) => fresh.has(row.studentId));
    const selected = students.find((row) => row.studentId === selectedId) ?? students[0];
    const total = monitor.totalQuestions;

    function timeLeft(row: MonitorRow): string {
        if (row.status !== 'IN_PROGRESS' || row.deadline === null) {
            return row.status === 'NOT_STARTED' ? 'Chưa bắt đầu' : 'Đã kết thúc';
        }
        return formatClock(remainingMs(row.deadline, monitor.serverTime, monitor.receivedAt, now));
    }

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
                    title="Kỳ thi đang tắt giám sát: không ghi rời tab, thoát toàn màn hình. Vi phạm đã ghi trước đó vẫn hiện bên dưới. Bật lại ở tab Tổng quan."
                />
            )}

            {monitor.status === 'SCHEDULED' && (
                <Alert type="info" showIcon title="Kỳ thi chưa mở. Học sinh đã nhập mã hiện ở đây với trạng thái Chưa bắt đầu." />
            )}

            <div className={styles.toolbar}>
                <div role="group" aria-label="Lọc học sinh" className={styles.filters}>
                    {(Object.keys(FILTER_LABEL) as Filter[]).map((key) => (
                        <button
                            key={key}
                            type="button"
                            aria-pressed={filter === key}
                            className={filter === key ? styles.filterOn : styles.filter}
                            onClick={() => setFilter(key)}
                        >
                            {FILTER_LABEL[key]} ({students.filter((row) => matches(key, row)).length})
                        </button>
                    ))}
                </div>
                <div className={styles.muted}>
                    {monitor.status === 'CLOSED' ? 'Kỳ thi đã kết thúc, đang xem lại' : 'Tự cập nhật mỗi 5 giây'}
                </div>
            </div>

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
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th scope="col">Học sinh</th>
                                <th scope="col">Trạng thái</th>
                                <th scope="col">Đã làm</th>
                                <th scope="col">Còn lại</th>
                                <th scope="col">Vi phạm</th>
                            </tr>
                        </thead>
                        <tbody>
                            {shown.map((row) => {
                                const here = row.studentId === selected?.studentId;
                                const percent = total === 0 ? 0 : Math.round((row.answeredCount / total) * 100);
                                return (
                                    <tr
                                        key={row.studentId}
                                        className={[here ? styles.rowSelected : '', fresh.has(row.studentId) ? styles.rowFresh : ''].join(' ')}
                                    >
                                        <td>
                                            <button
                                                type="button"
                                                aria-pressed={here}
                                                className={styles.nameButton}
                                                onClick={() => select(row.studentId)}
                                            >
                                                {studentName(row)}
                                            </button>
                                        </td>
                                        <td><span className={styles[`tag_${row.status}`]}>{STATE_LABEL[row.status]}</span></td>
                                        <td>
                                            <div className={styles.progress}>
                                                <div aria-hidden="true" className={styles.bar}>
                                                    <div className={styles.barFill} style={{ width: `${percent}%` }} />
                                                </div>
                                                <span>{row.answeredCount}/{total}</span>
                                            </div>
                                        </td>
                                        <td className={row.status === 'IN_PROGRESS' ? undefined : styles.muted}>{timeLeft(row)}</td>
                                        <td>
                                            <span className={row.violationCount >= 3 ? styles.vioHigh : row.violationCount > 0 ? styles.vio : styles.vioNone}>
                                                {row.violationCount}
                                            </span>
                                            {fresh.has(row.studentId) && <span className={styles.freshBadge}>Mới</span>}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                    {shown.length === 0 && (
                        <div className={styles.empty}>
                            {students.length === 0 ? (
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
                    )}
                </div>

                {selected !== undefined && <StudentPanel key={selected.studentId} monitor={monitor} row={selected} />}
            </div>
        </Flex>
    );
}

/** Nhật ký và thao tác cho học sinh đang chọn. */
function StudentPanel({ monitor, row }: { monitor: ReceivedMonitor; row: MonitorRow }) {
    const { message } = App.useApp();
    const queryClient = useQueryClient();
    const [dialog, setDialog] = useState<'extend' | 'lock' | null>(null);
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
        mutationFn: (run: () => Promise<void>) => run(),
        onSuccess: () => {
            setDialog(null);
            void queryClient.invalidateQueries({ queryKey: ['monitor', monitor.sessionId] });
            void queryClient.invalidateQueries({ queryKey: ['monitor-events', monitor.sessionId, attemptId] });
            void queryClient.invalidateQueries({ queryKey: ['session-results', monitor.sessionId] });
        },
        onError: (error) => {
            // Bài vừa kết thúc (nộp, hết giờ) thì thao tác không còn hợp lệ: đóng hộp thoại và tải lại.
            setDialog(null);
            message.error(error.message);
            void queryClient.invalidateQueries({ queryKey: ['monitor', monitor.sessionId] });
        },
    });

    const log = events.data?.content ?? [];

    return (
        <aside aria-label="Nhật ký học sinh" className={styles.panel}>
            <div>
                <h2 className={styles.panelTitle}>{name}</h2>
                <div className={styles.muted}>{STATE_LABEL[row.status]}, {row.violationCount} lần vi phạm</div>
            </div>

            {row.status === 'IN_PROGRESS' && attemptId !== null && (
                <div className={styles.actions}>
                    <Button size="large" className={styles.extendButton} onClick={() => {
                        setMinutes(10);
                        setDialog('extend');
                    }}>
                        Cộng giờ
                    </Button>
                    <Button size="large" danger onClick={() => setDialog('lock')}>Khóa bài</Button>
                </div>
            )}

            <h3 className={styles.logTitle}>Nhật ký</h3>
            {attemptId === null && <div className={styles.muted}>Học sinh chưa bắt đầu làm bài.</div>}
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
                open={dialog === 'extend'}
                title={<span className={styles.dialogTitle}>Cộng giờ cho {name}</span>}
                okText="Cộng giờ"
                cancelText="Hủy"
                confirmLoading={act.isPending}
                okButtonProps={{ disabled: minutes === null || minutes < 1 }}
                onOk={() => act.mutate(() => extendTime(attemptId!, minutes!))}
                onCancel={() => setDialog(null)}
            >
                <div className={styles.field}>
                    <label htmlFor="extend-minutes" className={styles.label}>Số phút cộng thêm</label>
                    <InputNumber id="extend-minutes" size="large" min={1} precision={0} value={minutes} onChange={setMinutes} />
                </div>
                <p className={styles.muted}>Bài này có thể kết thúc sau giờ đóng kỳ thi. Kỳ thi sẽ chờ bài này xong mới đóng.</p>
            </Modal>

            <Modal
                open={dialog === 'lock'}
                title={<span className={styles.dialogTitle}>Khóa bài của {name}?</span>}
                okText="Khóa bài"
                cancelText="Hủy"
                okButtonProps={{ danger: true }}
                confirmLoading={act.isPending}
                onOk={() => act.mutate(() => lockAttempt(attemptId!))}
                onCancel={() => setDialog(null)}
            >
                <p>Bài kết thúc ngay và được chấm từ các đáp án đã lưu. Không mở lại được.</p>
            </Modal>
        </aside>
    );
}
