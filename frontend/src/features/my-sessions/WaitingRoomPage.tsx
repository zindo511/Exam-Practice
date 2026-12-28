import { useEffect, useState } from 'react';
import { Alert, App, Button } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError } from '../../shared/http';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { PageSkeleton } from '../../shared/Skeletons';
import { listenEvents } from '../../shared/sse';
import { StatusView } from '../../shared/StatusView';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { enterFullscreen, exitFullscreen } from '../attempt/fullscreen';
import { formatDateTime, formatMaxAttempts, formatScore } from '../sessions/format';
import { getMySession, startAttempt, type MySession } from './api';
import { ATTEMPT_LABEL } from './labels';
import { MyAttemptList } from './MyAttemptList';
import styles from './MySessions.module.css';
import { canRetake, listPath, retakeLabel } from './nextStep';

export function WaitingRoomPage() {
    const id = Number(useParams().sessionId);
    const queryClient = useQueryClient();

    // Tải trước chunk trang làm bài (router.tsx tải từng trang khi cần) lúc học sinh còn chờ, để khi kỳ thi mở và cả
    // lớp cùng bấm bắt đầu thì trang làm bài có sẵn, không phải chờ tải. Lỗi bỏ qua: lúc vào trang, router tải lại
    // và tự xử lý (staleChunk.ts).
    useEffect(() => {
        import('../attempt/AttemptPage').catch(() => undefined);
    }, []);
    const session = useQuery({
        queryKey: ['my-session', id],
        queryFn: () => getMySession(id),
        enabled: Number.isInteger(id),
        // Thay đổi đến qua SSE bên dưới; không cần tải lại mỗi lần quay lại tab.
        refetchOnWindowFocus: false,
    });

    // Kỳ thi chưa mở: tải một lần ở trên, rồi chỉ nghe sự kiện, không hỏi lặp lại (ADR-0024). Có sự kiện
    // (exam_opened, exam_cancelled, exam_closed) thì tải lại một lần để có thời lượng và trạng thái mới.
    const waiting = session.data !== undefined && session.data.attemptId === null && session.data.status === 'SCHEDULED';
    useEffect(() => {
        if (!waiting) {
            return undefined;
        }
        const controller = new AbortController();
        void listenEvents(`/api/exam/my-sessions/${id}/events`, () => {
            controller.abort();
            void queryClient.invalidateQueries({ queryKey: ['my-session', id] });
            void queryClient.invalidateQueries({ queryKey: ['my-sessions'] });
        }, controller.signal);
        return () => controller.abort();
    }, [waiting, id, queryClient]);

    const notFound = !Number.isInteger(id)
        || (session.error instanceof ApiError && session.error.code === 'SESSION_NOT_FOUND');
    if (notFound) {
        return (
            <StatusView
                centered={false}
                status="404"
                title="Không tìm thấy kỳ thi"
                subTitle="Bạn chưa tham gia kỳ thi này. Nhập mã giáo viên đưa, hoặc vào từ danh sách nếu kỳ thi được giao cho lớp bạn."
                actionLabel="Về Kỳ thi của tôi"
                to="/student"
            />
        );
    }
    if (session.data === undefined) {
        if (session.isError) {
            return <QueryError error={session.error} onRetry={() => void session.refetch()} />;
        }
        return <PageSkeleton />;
    }
    return (
        <WaitingRoom
            session={session.data}
            refreshing={session.isFetching}
            onRefresh={() => void session.refetch()}
        />
    );
}

function WaitingRoom({
    session,
    refreshing,
    onRefresh,
}: {
    session: MySession;
    refreshing: boolean;
    onRefresh: () => void;
}) {
    useDocumentTitle(`${session.title} – Phòng chờ`);
    const { modal } = App.useApp();
    const queryClient = useQueryClient();
    const navigate = useNavigate();

    const start = useMutation({
        mutationFn: () => startAttempt(session.id),
        onSuccess: (attempt) => {
            void queryClient.invalidateQueries({ queryKey: ['my-sessions'] });
            void queryClient.invalidateQueries({ queryKey: ['my-session', session.id] });
            void queryClient.invalidateQueries({ queryKey: ['my-attempts', session.id] });
            navigate(`/student/attempts/${attempt.id}`);
        },
        onError: (error) => {
            exitFullscreen();
            // Đã bắt đầu ở tab khác, đã hết lượt hoặc kỳ thi vừa đóng: tải lại để thấy nút đúng.
            if (error instanceof ApiError
                && (error.code === 'ATTEMPT_ALREADY_STARTED'
                    || error.code === 'ATTEMPT_LIMIT_REACHED'
                    || error.code === 'SESSION_NOT_OPEN')) {
                void queryClient.invalidateQueries({ queryKey: ['my-session', session.id] });
            }
        },
    });

    const retake = canRetake(session);

    function confirmStart(): void {
        modal.confirm({
            title: retake ? `Bắt đầu lần ${session.attemptCount + 1}?` : 'Bắt đầu làm bài?',
            content: session.durationMinutes === null
                ? 'Đồng hồ bắt đầu chạy ngay và không dừng lại.'
                : `Bạn có ${session.durationMinutes} phút. Đồng hồ bắt đầu chạy ngay và không dừng lại.`,
            okText: 'Bắt đầu',
            cancelText: 'Chưa',
            onOk: () => {
                // Vào toàn màn hình ngay trong lúc bấm; trang làm bài mở trong cùng tab nên vẫn giữ toàn màn hình.
                if (session.proctored) {
                    enterFullscreen();
                }
                return start.mutateAsync().catch(() => undefined);
            },
        });
    }

    return (
        <div className={styles.page}>
            <PageHeader title={session.title} back={{ to: listPath(session), label: 'Kỳ thi của tôi' }} />

            <section className={styles.roomPanel} aria-live="polite">
                <RoomState session={session} />
                {session.attemptId === null && session.status === 'SCHEDULED' && (
                    <div className={styles.waitingActions}>
                        <span className={styles.sseIndicator}>
                            <span aria-hidden="true" className={styles.sseDot} />
                            {refreshing ? 'Đang kiểm tra trạng thái…' : 'Đang tự động chờ kỳ thi mở'}
                        </span>
                        <Button type="link" size="small" icon={<ReloadOutlined />} loading={refreshing} onClick={onRefresh}>
                            Kiểm tra ngay
                        </Button>
                    </div>
                )}
                {session.attemptId === null && session.status === 'OPEN' && (
                    <Button type="primary" size="large" loading={start.isPending} onClick={confirmStart}>
                        Bắt đầu làm bài
                    </Button>
                )}
                {retake && (
                    <Button type="primary" size="large" loading={start.isPending} onClick={confirmStart}>
                        {retakeLabel(session)}
                    </Button>
                )}
                {session.attemptId !== null && (
                    <Link
                        to={`/student/attempts/${session.attemptId}`}
                        className={session.attemptStatus === 'IN_PROGRESS' ? styles.primaryLink : styles.secondaryLink}
                        onClick={session.attemptStatus === 'IN_PROGRESS' && session.proctored ? enterFullscreen : undefined}
                    >
                        {session.attemptStatus === 'IN_PROGRESS'
                            ? 'Tiếp tục làm bài'
                            : session.attemptCount > 1 ? 'Xem bài làm lần mới nhất' : 'Xem bài làm'}
                    </Link>
                )}
                {start.error !== null && <Alert type="error" showIcon title={start.error.message} />}
            </section>

            <div className={styles.roomColumns}>
                <section className={styles.panel} aria-labelledby="info-title">
                    <h2 id="info-title" className={styles.sectionTitle}>Thông tin kỳ thi</h2>
                    <dl className={styles.facts}>
                        <dt>Giờ mở</dt>
                        <dd>{formatDateTime(session.startAt)}</dd>
                        <dt>Giờ đóng</dt>
                        <dd>{formatDateTime(session.endAt)}</dd>
                        <dt>Thời gian làm bài</dt>
                        <dd>{session.durationMinutes === null ? 'Biết khi kỳ thi mở' : `${session.durationMinutes} phút`}</dd>
                        <dt>Thang điểm</dt>
                        <dd>{session.maxScore}</dd>
                        <dt>Số lần làm bài</dt>
                        <dd>{formatMaxAttempts(session.maxAttempts)}</dd>
                    </dl>
                    {session.attemptCount > 1 && (
                        <>
                            <h3 className={styles.subSectionTitle}>Các lần đã làm</h3>
                            <MyAttemptList sessionId={session.id} maxScore={session.maxScore} bestScore={session.score} />
                        </>
                    )}
                </section>
                <section className={styles.panel} aria-labelledby="rules-title">
                    <h2 id="rules-title" className={styles.sectionTitle}>Luật làm bài</h2>
                    <ul className={styles.rules}>
                        {session.maxAttempts === 1 ? (
                            <li>Mỗi bạn chỉ được làm <strong>một lần</strong>.</li>
                        ) : (
                            <li>
                                Được làm <strong>{session.maxAttempts === 0 ? 'không giới hạn số lần' : `tối đa ${session.maxAttempts} lần`}</strong>
                                {' '}khi kỳ thi còn mở, mỗi lần làm xong mới được làm lần sau. Điểm tính là lần <strong>cao nhất</strong>.
                            </li>
                        )}
                        <li>Đồng hồ chạy từ lúc bấm "Bắt đầu" và không dừng lại, kể cả khi đóng trình duyệt.</li>
                        <li>Hạn chót không vượt quá giờ đóng kỳ thi; vào muộn thì có ít thời gian hơn.</li>
                        <li>Đáp án được <strong>tự lưu</strong> sau mỗi lần chọn. Hết giờ thì bài được tự nộp.</li>
                        {session.proctored && (
                            <li>Đề chỉ hiện khi <strong>toàn màn hình</strong>. Rời khỏi trang làm bài hoặc thoát toàn màn hình sẽ được ghi lại cho giáo viên.</li>
                        )}
                    </ul>
                </section>
            </div>
        </div>
    );
}

function RoomState({ session }: { session: MySession }) {
    if (session.attemptStatus !== null) {
        const finished = session.attemptStatus !== 'IN_PROGRESS';
        const titleClass = session.attemptStatus === 'IN_PROGRESS'
            ? styles.roomTitleOpen
            : session.attemptStatus === 'SUBMITTED'
                ? styles.roomTitleSuccess
                : session.attemptStatus === 'LOCKED'
                    ? styles.roomTitleWarning
                    : styles.roomTitleNeutral;
        return (
            <div className={styles.roomHeaderBlock}>
                <div className={titleClass}>{ATTEMPT_LABEL[session.attemptStatus]}</div>
                {finished && session.score !== null && (
                    <div>
                        {session.attemptCount > 1 ? `Điểm cao nhất sau ${session.attemptCount} lần ` : 'Điểm '}
                        <strong>{formatScore(session.score)}</strong>/{session.maxScore}, đúng {session.correctCount} câu.
                    </div>
                )}
                {finished && session.score === null && <div className={styles.muted}>Giáo viên chưa công bố điểm.</div>}
            </div>
        );
    }
    switch (session.status) {
        case 'SCHEDULED':
            return (
                <div className={styles.roomHeaderBlock}>
                    <div className={styles.roomTitleNeutral}>Kỳ thi chưa mở</div>
                    <Countdown startAt={session.startAt} />
                    <div className={styles.muted}>
                        Mở lúc {formatDateTime(session.startAt)}, hoặc sớm hơn nếu giáo viên mở. Cứ để trang này mở,
                        nút "Bắt đầu làm bài" sẽ tự hiện.
                    </div>
                </div>
            );
        case 'OPEN':
            return (
                <div className={styles.roomHeaderBlock}>
                    <div className={styles.roomTitleOpen}>Kỳ thi đã mở</div>
                    <div className={styles.muted}>Đọc luật làm bài bên dưới rồi bấm "Bắt đầu làm bài".</div>
                </div>
            );
        case 'CLOSED':
            return (
                <div className={styles.roomHeaderBlock}>
                    <div className={styles.roomTitleMuted}>Kỳ thi đã kết thúc. Bạn không làm bài trong kỳ thi này.</div>
                </div>
            );
        case 'CANCELLED':
            return (
                <div className={styles.roomHeaderBlock}>
                    <div className={styles.roomTitleDanger}>Giáo viên đã hủy kỳ thi này.</div>
                </div>
            );
    }
}

/**
 * Đếm ngược tới giờ mở theo đồng hồ máy (chỉ để tham khảo; kỳ thi thật sự mở khi server báo qua SSE). Hết giờ
 * mà chưa có tin thì báo đang chờ mở.
 */
function Countdown({ startAt }: { startAt: string }) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, []);
    const ms = Date.parse(startAt) - now;
    if (ms <= 0) {
        return <div className={styles.countdownWaiting}>Sắp mở, đang chờ hệ thống…</div>;
    }
    return (
        <div className={styles.countdown}>
            <span className={styles.countdownLabel}>Mở sau</span>
            <span className={styles.countdownValue}>{formatCountdown(ms)}</span>
        </div>
    );
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "2 ngày 03:15:09" khi còn từ một ngày, không thì "03:15:09". */
function formatCountdown(ms: number): string {
    const total = Math.ceil(ms / 1000);
    const days = Math.floor(total / 86400);
    const clock = `${pad(Math.floor((total % 86400) / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
    return days > 0 ? `${days} ngày ${clock}` : clock;
}
